import 'server-only';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { getDb } from '@/db';
import { accounts, sessions, users } from '@/db/schema';
import { PROVIDERS, type Provider } from '@/lib/constants';
import { duplicateKey, startSession, takeInviter } from './auth';
import { HttpError } from './http';

/** Who the provider says this is. `email` is set only when the provider has verified it. */
type Identity = { id: string; name: string; email: string | null };
type Raw = Record<string, unknown>;

const FB = 'v23.0';
const CONFIG: Record<Provider, { authorize: string; token: string; profile: string; scope: string; pkce: boolean; read: (p: Raw) => Identity }> = {
  line: {
    authorize: 'https://access.line.me/oauth2/v2.1/authorize',
    token: 'https://api.line.me/oauth2/v2.1/token',
    profile: 'https://api.line.me/v2/profile',
    scope: 'profile',
    pkce: true,
    read: (p) => ({ id: str(p.userId), name: str(p.displayName), email: null }),
  },
  google: {
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    profile: 'https://openidconnect.googleapis.com/v1/userinfo',
    scope: 'openid email profile',
    pkce: true,
    read: (p) => ({ id: str(p.sub), name: str(p.name), email: p.email_verified === true ? str(p.email).toLowerCase() || null : null }),
  },
  facebook: {
    authorize: `https://www.facebook.com/${FB}/dialog/oauth`,
    token: `https://graph.facebook.com/${FB}/oauth/access_token`,
    profile: `https://graph.facebook.com/${FB}/me?fields=id,name`,
    scope: 'public_profile',
    pkce: false,
    read: (p) => ({ id: str(p.id), name: str(p.name), email: null }),
  },
};

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const site = () => (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
const redirectUri = (p: Provider) => `${site()}/api/oauth/${p}/callback`;
export const pageUrl = (path: string) => site() + path;
export const isProvider = (v: string): v is Provider => (PROVIDERS as readonly string[]).includes(v);

function keys(p: Provider) {
  // Trimmed, because a space or line break is easily copied along with a key.
  const id = process.env[`${p.toUpperCase()}_CLIENT_ID`]?.trim();
  const secret = process.env[`${p.toUpperCase()}_CLIENT_SECRET`]?.trim();
  return id && secret ? { id, secret } : null;
}
export const isReady = (p: Provider) => !!keys(p);

const COOKIE = 'matcha_oauth';
const COOKIE_PATH = '/api/oauth';

/** Why a sign-in failed, as the `error` value the sign-in page explains. */
export class SignInError extends Error {
  constructor(
    readonly reason: 'lost' | 'setup',
    message: string,
  ) {
    super(message);
  }
}

/**
 * Remembers this attempt in a short-lived cookie and returns the provider's sign-in address.
 * LINE normally switches to its app and back, which on iOS can return to another browser or lose the
 * attempt. `stay` signs in on LINE's web page instead, as LINE advises after such a failure.
 */
export async function beginSignIn(p: Provider, stay = false): Promise<string> {
  const key = keys(p);
  if (!key) throw new Error(`${p} is not configured`);
  const state = randomBytes(24).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  (await cookies()).set(COOKIE, `${p}.${state}.${verifier}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: COOKIE_PATH,
    maxAge: 600,
  });
  const q = new URLSearchParams({ response_type: 'code', client_id: key.id, redirect_uri: redirectUri(p), scope: CONFIG[p].scope, state });
  if (p === 'line' && stay) q.set('disable_auto_login', 'true');
  if (CONFIG[p].pkce) {
    q.set('code_challenge', createHash('sha256').update(verifier).digest('base64url'));
    q.set('code_challenge_method', 'S256');
  }
  return `${CONFIG[p].authorize}?${q}`;
}

/** Checks that the reply belongs to the attempt this browser started, then signs the person in. */
export async function finishSignIn(p: Provider, query: URLSearchParams) {
  const jar = await cookies();
  const [provider, state = '', verifier = ''] = (jar.get(COOKIE)?.value ?? '').split('.');
  jar.delete({ name: COOKIE, path: COOKIE_PATH });
  const key = keys(p);
  const code = query.get('code');
  if (!key || !code) throw new Error('no code in the reply');
  if (provider !== p || !same(state, query.get('state') ?? '')) throw new SignInError('lost', provider ? 'state does not match' : 'this browser did not start the sign-in');

  const token = await getJson(CONFIG[p].token, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(p),
      client_id: key.id,
      client_secret: key.secret,
      ...(CONFIG[p].pkce ? { code_verifier: verifier } : {}),
    }),
  });
  const who = CONFIG[p].read(await getJson(CONFIG[p].profile, { headers: { Authorization: `Bearer ${str(token.access_token)}` } }));
  if (!who.id) throw new Error('no account id in the profile');
  await startSession(await userFor(p, who));
}

/** The LIFF app that opens this site inside LINE, once it and LINE sign-in are both set up. */
export const liffId = () => (isReady('line') && process.env.LIFF_ID?.trim()) || null;

/**
 * Signs in with the access token LINE gives a LIFF app. The same person gets the same account as with
 * the LINE button, because the LIFF app belongs to the same LINE Login channel.
 */
export async function signInLiff(body: Raw) {
  const key = keys('line');
  if (!key || !liffId()) throw new HttpError(404, 'ไม่พบข้อมูล');
  const token = str(body.access_token);
  if (!token || token.length > 2000) throw new HttpError(400, 'ข้อมูลไม่ถูกต้อง');
  let who: Identity;
  try {
    // Any LINE app can get a token for its own visitors, so one issued to another channel proves nothing here.
    const info = await getJson(`https://api.line.me/oauth2/v2.1/verify?${new URLSearchParams({ access_token: token })}`, {});
    if (info.client_id !== key.id || !(Number(info.expires_in) > 0)) throw new Error('the token is for another channel or has expired');
    who = CONFIG.line.read(await getJson(CONFIG.line.profile, { headers: { Authorization: `Bearer ${token}` } }));
    if (!who.id) throw new Error('no account id in the profile');
  } catch (e) {
    console.error('LIFF sign-in failed:', (e as Error).message);
    throw new HttpError(401, 'ยังเข้าด้วย LINE ไม่ได้ ลองอีกครั้งนะ');
  }
  await startSession(await userFor('line', who));
}

function same(a: string, b: string) {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y);
}

async function getJson(url: string, init: RequestInit): Promise<Raw> {
  const res = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(10_000) });
  if (!res.ok) {
    // The body can hold tokens, so only the status and the standard error name are reported.
    const { error } = ((await res.json().catch(() => null)) ?? {}) as Raw;
    const name = typeof error === 'string' && /^[a-z_]{1,40}$/i.test(error) ? ` ${error}` : '';
    const message = `${new URL(url).host} answered ${res.status}${name}`;
    throw /^ (invalid|unauthorized)_client$/i.test(name) ? new SignInError('setup', `${message}: check the client id and secret`) : new Error(message);
  }
  return (await res.json()) as Raw;
}

/** The user behind a social account, created on the first sign-in. */
async function userFor(provider: Provider, who: Identity): Promise<string> {
  const db = await getDb();
  const find = async () => {
    const [a] = await db
      .select({ id: accounts.user_id })
      .from(accounts)
      .where(and(eq(accounts.provider, provider), eq(accounts.provider_id, who.id)));
    return a?.id;
  };
  const known = await find();
  if (known) return known;

  if (who.email) {
    const [old] = await db.select({ id: users.id }).from(users).where(eq(users.email, who.email));
    if (old) {
      // Nobody proved they owned this address when the password account was made, so lock out whoever made it.
      await db.transaction(async (tx) => {
        await tx.insert(accounts).values({ provider, provider_id: who.id, user_id: old.id });
        await tx.update(users).set({ password_hash: null }).where(eq(users.id, old.id));
        await tx.delete(sessions).where(eq(sessions.user_id, old.id));
      });
      return old.id;
    }
  }

  const display_name = Array.from(who.name.trim()).slice(0, 40).join('') || 'Matcha lover';
  const invited_by = await takeInviter();
  const base = who.name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 18) || 'matcha';
  for (let attempt = 0; ; attempt++) {
    const id = crypto.randomUUID();
    const handle = attempt === 0 && base.length >= 3 && base !== 'matcha' ? base : `${base}.${randomInt(1000, 99999)}`;
    try {
      await db.transaction(async (tx) => {
        await tx.insert(users).values({ id, email: who.email, handle, display_name, hue: randomInt(360), invited_by });
        await tx.insert(accounts).values({ provider, provider_id: who.id, user_id: id });
      });
      return id;
    } catch (e) {
      if (!duplicateKey(e) || attempt >= 5) throw e;
      // Either the handle is taken, or a second tab just created this account.
      const now = await find();
      if (now) return now;
    }
  }
}
