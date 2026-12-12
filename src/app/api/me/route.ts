import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { follows, likes, users } from '@/db/schema';
import { HANDLE_TAKEN, currentUser, duplicateKey, readHandle, requireUser } from '@/server/auth';
import { HttpError, readJson, route, text } from '@/server/http';

/** The signed-in user with what they like and follow, or null. */
export const GET = route(async () => {
  const profile = await currentUser();
  if (!profile) return null;
  const db = await getDb();
  const [l, f] = await Promise.all([
    db.select({ id: likes.review_id }).from(likes).where(eq(likes.user_id, profile.id)),
    db.select({ id: follows.followee_id }).from(follows).where(eq(follows.follower_id, profile.id)),
  ]);
  return { profile, likes: l.map((r) => r.id), following: f.map((r) => r.id) };
});

export const PATCH = route(async (req) => {
  const me = await requireUser();
  const body = await readJson(req);
  const changes = {
    display_name: text(body.display_name, 'ชื่อที่แสดง', 40, 1),
    bio: text(body.bio, 'แนะนำตัว', 120),
    ...(body.handle === undefined ? {} : { handle: readHandle(body.handle) }),
  };
  try {
    await (await getDb()).update(users).set(changes).where(eq(users.id, me.id));
  } catch (e) {
    throw duplicateKey(e) ? new HttpError(409, HANDLE_TAKEN) : e;
  }
});
