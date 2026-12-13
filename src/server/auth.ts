import 'server-only';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { and, eq, gt, lt } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { getDb } from '@/db';
import { sessions, users } from '@/db/schema';
import { hashPassword, verifyPassword } from '@/lib/password';
import { INVITE_COOKIE } from '@/lib/invite';
import { HttpError, text } from './http';

const COOKIE = 'matcha_session';
const MAX_AGE = 60 * 60 * 24 * 60;
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export const profileColumns = { id: users.id, handle: users.handle, display_name: users.display_name, bio: users.bio, hue: users.hue };

export async function currentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [user] = await db
    .select(profileColumns)
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.user_id))
    .where(and(eq(sessions.token_hash, sha256(token)), gt(sessions.expires_at, new Date())));
  return user ?? null;
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new HttpError(401, 'เข้าสู่ระบบก่อนนะ');
  return user;
}

export async function startSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const db = await getDb();
  await db.delete(sessions).where(lt(sessions.expires_at, new Date()));
  await db.insert(sessions).values({ token_hash: sha256(token), user_id: userId, expires_at: new Date(Date.now() + MAX_AGE * 1000) });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE,
  });
}

// Attempts per key in the last 15 minutes. In memory, so a restart clears it.
const attempts = new Map<string, number[]>();
function throttle(key: string, max: number) {
  const since = Date.now() - 15 * 60_000;
  if (attempts.size > 5000) for (const [k, v] of attempts) if (v[v.length - 1] < since) attempts.delete(k);
  const recent = (attempts.get(key) ?? []).filter((t) => t > since);
  if (recent.length >= max) throw new HttpError(429, 'ลองหลายครั้งเกินไป รอ 15 นาทีแล้วลองใหม่');
  attempts.set(key, [...recent, Date.now()]);
}

const clientIp = (req: Request) => req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';

export const HANDLE_TAKEN = 'ชื่อผู้ใช้นี้มีคนใช้แล้ว';

export function readHandle(v: unknown) {
  const handle = typeof v === 'string' ? v.trim().toLowerCase() : '';
  if (!HANDLE_RE.test(handle)) throw new HttpError(400, 'ชื่อผู้ใช้ใช้ได้เฉพาะตัวอักษรอังกฤษ ตัวเลข จุด หรือขีดล่าง 3–24 ตัว');
  return handle;
}

/** The database's message when an insert or update hit a unique key, otherwise null. */
export function duplicateKey(e: unknown): string | null {
  const cause = ((e as Error).cause ?? e) as { code?: string; message: string };
  return cause.code === 'ER_DUP_ENTRY' ? cause.message : null;
}

function credentials(body: Record<string, unknown>) {
  const email = text(body.email, 'อีเมล', 254, 3).toLowerCase();
  const password = body.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'อีเมลไม่ถูกต้อง');
  if (typeof password !== 'string' || password.length > 200) throw new HttpError(400, 'รหัสผ่านไม่ถูกต้อง');
  return { email, password };
}

// Compared against when the email is unknown, so both cases take the same time.
let decoy: Promise<string> | undefined;

/** Passwords are only for tests and local work. People sign in with LINE, Google or Facebook (oauth.ts). */
function passwordsOnly() {
  if (process.env.PASSWORD_LOGIN !== '1') throw new HttpError(404, 'ไม่พบข้อมูล');
}

export const demoEnabled = () => process.env.NODE_ENV !== 'production' && process.env.PASSWORD_LOGIN === '1';

/** One-click sign-in as the seeded demo user. Never available in a production build. */
export async function signInDemo() {
  if (!demoEnabled()) throw new HttpError(404, 'ไม่พบข้อมูล');
  const [user] = await (await getDb()).select({ id: users.id }).from(users).where(eq(users.email, 'you@matcha.test'));
  if (!user) throw new HttpError(404, 'ยังไม่มีบัญชีทดลอง รัน npm run seed ก่อน');
  await startSession(user.id);
}

export async function signIn(req: Request, body: Record<string, unknown>) {
  passwordsOnly();
  const { email, password } = credentials(body);
  const key = `in:${clientIp(req)}:${email}`;
  throttle(key, 10);
  const db = await getDb();
  const [user] = await db.select({ id: users.id, password_hash: users.password_hash }).from(users).where(eq(users.email, email));
  decoy ??= hashPassword(randomBytes(16).toString('hex'));
  const ok = await verifyPassword(password, user?.password_hash ?? (await decoy));
  if (!user || !ok) throw new HttpError(401, 'อีเมลหรือรหัสผ่านไม่ถูกต้อง');
  attempts.delete(key);
  await startSession(user.id);
}

export const HANDLE_RE = /^[a-z0-9._]{3,24}$/;

/** Who invited the account being created, if anyone. The invite is used up either way. */
export async function takeInviter(): Promise<string | null> {
  const jar = await cookies();
  const handle = jar.get(INVITE_COOKIE)?.value;
  if (!handle) return null;
  jar.delete(INVITE_COOKIE);
  if (!HANDLE_RE.test(handle)) return null;
  const db = await getDb();
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.handle, handle));
  return u?.id ?? null;
}

export async function signUp(req: Request, body: Record<string, unknown>) {
  passwordsOnly();
  const { email, password } = credentials(body);
  if (password.length < 8) throw new HttpError(400, 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัว');
  const handle = readHandle(body.handle);
  const display_name = text(body.display_name, 'ชื่อที่แสดง', 40, 1);
  throttle(`up:${clientIp(req)}`, 20);
  const db = await getDb();
  const password_hash = await hashPassword(password);
  const id = crypto.randomUUID();
  const invited_by = await takeInviter();
  try {
    await db.insert(users).values({ id, email, password_hash, handle, display_name, hue: randomInt(360), invited_by });
  } catch (e) {
    const dup = duplicateKey(e);
    if (!dup) throw e;
    throw new HttpError(409, dup.includes('users_handle_unique') ? HANDLE_TAKEN : 'อีเมลนี้สมัครไว้แล้ว');
  }
  await startSession(id);
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await getDb()).delete(sessions).where(eq(sessions.token_hash, sha256(token)));
  jar.delete(COOKIE);
}
