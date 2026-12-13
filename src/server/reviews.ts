import 'server-only';
import { and, desc, eq, inArray, or, like, sql, type SQL } from 'drizzle-orm';
import { getDb } from '@/db';
import { comments, follows, likes, photos, reviews, topLists, users } from '@/db/schema';
import { DICTS } from '@/lib/i18n';
import { DRINKS, GRADES, MAX_TAGS, SCORE_KEYS, SWEETS, TIERS, type Drink, type Tier } from '@/lib/constants';
import { MAX_TAG_LENGTH, cleanTag, tagKey } from '@/lib/tags';
import type { FeedReview, PlaceDetail, PlaceRanking, ProfileStats } from '@/lib/types';
import { HttpError, isUuid, text } from './http';

const score = sql<number>`(${reviews.umami} + ${reviews.strong} + ${reviews.aroma} + ${reviews.color} + ${reviews.value}) / 5`.mapWith(Number);
const likeCount = sql<number>`(select count(*) from ${likes} where ${likes.review_id} = ${reviews.id})`.mapWith(Number);
const commentCount = sql<number>`(select count(*) from ${comments} where ${comments.review_id} = ${reviews.id})`.mapWith(Number);

async function selectFeed(where: SQL | undefined, order: SQL[], limit: number): Promise<FeedReview[]> {
  const db = await getDb();
  const rows = await db
    .select({ r: reviews, score, handle: users.handle, display_name: users.display_name, hue: users.hue, like_count: likeCount, comment_count: commentCount })
    .from(reviews)
    .innerJoin(users, eq(users.id, reviews.user_id))
    .where(where)
    .orderBy(...order, desc(reviews.created_at))
    .limit(limit);
  return rows.map(({ r, ...rest }) => ({ ...r, ...rest, created_at: r.created_at.toISOString() }));
}

export async function listReviews(q: URLSearchParams, me: string | null) {
  const where: (SQL | undefined)[] = [];
  const filter = q.get('filter');
  if (filter === 'cafe' || filter === 'powder') where.push(eq(reviews.kind, filter));
  if (filter === 'mine' || filter === 'follow') {
    if (!me) return [];
    if (filter === 'mine') where.push(eq(reviews.user_id, me));
    else {
      const db = await getDb();
      where.push(inArray(reviews.user_id, db.select({ id: follows.followee_id }).from(follows).where(eq(follows.follower_id, me))));
    }
  }
  const user = q.get('user');
  if (user !== null) {
    if (!isUuid(user)) return [];
    where.push(eq(reviews.user_id, user));
  }
  const tag = q.get('tag');
  if (tag) where.push(sql`json_contains(${reviews.tags}, ${JSON.stringify(tag)})`);
  const term = (q.get('q') ?? '').trim().slice(0, 100);
  if (term) {
    const pattern = `%${term.replace(/[\\%_]/g, '\\$&')}%`;
    where.push(or(...[reviews.name, reviews.menu, reviews.body, users.handle, users.display_name].map((c) => like(c, pattern))));
  }
  const sort = q.get('sort');
  const limit = Math.min(500, Math.max(1, Math.trunc(Number(q.get('limit'))) || 40));
  return selectFeed(and(...where), sort === 'top' ? [desc(score)] : sort === 'hot' ? [desc(likeCount)] : [], limit);
}

export const getReview = async (id: string): Promise<FeedReview | null> => (await selectFeed(eq(reviews.id, id), [], 1))[0] ?? null;

/** Reviews of the same place or powder, grouped by exact name apart from letter case. */
export async function listRankings(kind: string | null): Promise<PlaceRanking[]> {
  const db = await getDb();
  // The newest review supplies the drink, colour and link. Links never contain a line break.
  const newest = (c: typeof reviews.drink | typeof reviews.color | typeof reviews.link) =>
    sql`substring_index(group_concat(${c} order by ${reviews.created_at} desc separator '\n'), '\n', 1)`;
  const avgScore = sql<number>`avg(${score})`.mapWith(Number);
  const count = sql<number>`count(*)`.mapWith(Number);
  return db
    .select({
      name: sql<string>`min(${reviews.name})`,
      kind: reviews.kind,
      drink: newest(reviews.drink) as SQL<Drink>,
      color: newest(reviews.color).mapWith(Number) as SQL<number>,
      link: newest(reviews.link) as SQL<string | null>,
      score: avgScore,
      vibe: sql<number | null>`avg(${reviews.vibe})`.mapWith((v) => (v === null ? null : Number(v))),
      review_count: count,
    })
    .from(reviews)
    .where(kind === 'cafe' || kind === 'powder' ? eq(reviews.kind, kind) : undefined)
    // A binary collation keeps Thai names that differ only by tone mark apart.
    .groupBy(sql`lower(trim(${reviews.name})) collate utf8mb4_bin`, reviews.kind)
    .orderBy(desc(avgScore), desc(count))
    .limit(50);
}

/** How the ranking tells places apart: the name without case or outer spaces, and the kind. */
const placeKey = (name: string) => sql`lower(trim(${name})) collate utf8mb4_bin`;

/** A café or powder page. Names match as in the ranking; null when nobody has reviewed it. */
export async function getPlace(kind: string, name: string): Promise<PlaceDetail | null> {
  const trimmed = name.trim();
  if ((kind !== 'cafe' && kind !== 'powder') || !trimmed || [...trimmed].length > 80) return null;
  const where = and(eq(reviews.kind, kind), sql`lower(trim(${reviews.name})) collate utf8mb4_bin = ${placeKey(trimmed)}`);
  const [rs, ranking] = await Promise.all([selectFeed(where, [], 500), listRankings(null)]);
  if (!rs.length) return null;

  const avg = (vs: number[]) => (vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null);
  const scores = Object.fromEntries(SCORE_KEYS.map((k) => [k, avg(rs.map((r) => Number(r[k]))) ?? 0])) as PlaceDetail['scores'];
  scores.vibe = avg(rs.flatMap((r) => (r.vibe == null ? [] : [Number(r.vibe)])));
  const price = avg(rs.flatMap((r) => (r.price ? [r.price] : [])));

  const menus = new Map<string, PlaceDetail['menus'][number]>();
  for (const r of rs) {
    const key = r.menu.trim().toLowerCase() || `#${r.drink}`;
    const m = menus.get(key) ?? { menu: r.menu.trim() || null, drink: r.drink, n: 0 };
    m.n++;
    menus.set(key, m);
  }
  const tags = new Map<string, { tag: string; n: number }>();
  for (const r of rs) for (const tag of r.tags) {
    const t = tags.get(tagKey(tag)) ?? { tag, n: 0 };
    t.n++;
    tags.set(tagKey(tag), t);
  }
  const [newest] = rs;
  const rank = ranking.findIndex((g) => g.kind === kind && g.name.trim().toLowerCase() === trimmed.toLowerCase());
  return {
    name: newest.name.trim(),
    kind,
    rank: rank < 0 ? null : rank + 1,
    score: avg(rs.map((r) => r.score))!,
    scores,
    review_count: rs.length,
    drink: newest.drink,
    color: newest.color,
    photo_id: rs.find((r) => r.photo_id)?.photo_id ?? null,
    link: rs.find((r) => r.link)?.link ?? null,
    price: price === null ? null : Math.round(price),
    menus: [...menus.values()].sort((a, b) => b.n - a.n).slice(0, 6),
    tags: [...tags.values()].sort((a, b) => b.n - a.n).slice(0, 10),
    reviews: rs,
  };
}

export async function getStats(id: string): Promise<ProfileStats> {
  const db = await getDb();
  const [[r], [followers], [following], [l], [inv], [me]] = await Promise.all([
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(reviews).where(eq(reviews.user_id, id)),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(follows).where(eq(follows.followee_id, id)),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(follows).where(eq(follows.follower_id, id)),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(likes).innerJoin(reviews, eq(reviews.id, likes.review_id)).where(eq(reviews.user_id, id)),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(users).where(eq(users.invited_by, id)),
    db.select({ invited_by: users.invited_by }).from(users).where(eq(users.id, id)),
  ]);
  return { id, review_count: r.n, follower_count: followers.n, following_count: following.n, like_count: l.n, invite_count: inv.n, invited: !!me?.invited_by };
}

const bad = (label: string) => new HttpError(400, `${label}ไม่ถูกต้อง`);

function number(v: unknown, label: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw bad(label);
  return v;
}
const rating = (v: unknown, label: string) => Math.round(number(v, label, 1, 5) * 10) / 10;

export function parseTier(v: unknown): Tier | null {
  if (v == null) return null;
  if (!TIERS.includes(v as Tier)) throw bad('tier ');
  return v as Tier;
}

function parseLink(v: unknown): string | null {
  const s = text(v, 'ลิงก์', 1000);
  if (!s) return null;
  const url = URL.parse(s);
  if (!url || !/^https?:$/.test(url.protocol) || url.href.length > 1000) throw bad('ลิงก์');
  return url.href;
}

function parseReview(b: Record<string, unknown>) {
  const kind = b.kind;
  if (kind !== 'cafe' && kind !== 'powder') throw bad('ประเภทรีวิว');
  if (typeof b.drink !== 'string' || !DRINKS.includes(b.drink as Drink)) throw bad('เมนู');
  if (b.sweet != null && !SWEETS.includes(b.sweet as number)) throw bad('ความหวาน');
  const grade = text(b.grade, 'เกรด', 20);
  if (grade && !GRADES.includes(grade)) throw bad('เกรด');
  if (!Array.isArray(b.tags) || b.tags.length > MAX_TAGS) throw bad('แท็ก');
  const [umami, strong, aroma, color, value] = SCORE_KEYS.map((k) => rating(b[k], 'คะแนน'));
  return {
    kind: kind as 'cafe' | 'powder',
    name: text(b.name, 'ชื่อ', 80, 1),
    menu: text(b.menu, 'ชื่อเมนู', 80),
    drink: b.drink as Drink,
    price: b.price == null ? null : Math.round(number(b.price, 'ราคา', 0, 100_000)),
    link: parseLink(b.link),
    umami,
    strong,
    aroma,
    color,
    value,
    vibe: b.vibe == null ? null : rating(b.vibe, 'คะแนน'),
    sweet: (b.sweet ?? null) as number | null,
    milk: text(b.milk, 'นม', 30),
    grade,
    tags: b.tags.map((t) => text(cleanTag(text(t, 'แท็ก', 100)), 'แท็ก', MAX_TAG_LENGTH, 1)),
    body: text(b.body, 'รีวิว', 240),
    tier: parseTier(b.tier),
  };
}

/**
 * Every tag in use, most used first. Counted here because MariaDB and MySQL unpack JSON differently.
 * Looks at the newest 5,000 reviews; beyond that, give tags a table of their own.
 */
export async function listTags(): Promise<string[]> {
  const rows = await (await getDb()).select({ tags: reviews.tags }).from(reviews).orderBy(desc(reviews.created_at)).limit(5000);
  const uses = new Map<string, { tag: string; n: number }>();
  // Oldest first, so a tag keeps the spelling it started with.
  for (const { tags } of rows.reverse())
    for (const tag of tags) {
      const known = uses.get(tagKey(tag));
      if (known) known.n++;
      else uses.set(tagKey(tag), { tag, n: 1 });
    }
  return [...uses.values()].sort((a, b) => b.n - a.n).slice(0, 500).map((u) => u.tag);
}

/** Drops repeats and uses the spelling already on the site, so one tag does not become several. */
async function settleTags(tags: string[]) {
  if (!tags.length) return tags;
  const known = new Map([...DICTS.en.tagIdeas, ...DICTS.th.tagIdeas, ...(await listTags())].map((t) => [tagKey(t), t]));
  return [...new Map(tags.map((t) => [tagKey(t), known.get(tagKey(t)) ?? t])).values()];
}

export const MAX_PHOTO = 3 * 1024 * 1024;

export async function createReview(me: string, input: Record<string, unknown>, photo: Buffer | null) {
  const values = parseReview(input);
  // The browser always sends a resized JPEG, so nothing else is accepted.
  if (photo && (photo.length > MAX_PHOTO || !photo.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])))) throw bad('รูป');
  const db = await getDb();
  values.tags = await settleTags(values.tags);
  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    const photo_id = photo && crypto.randomUUID();
    if (photo) await tx.insert(photos).values({ id: photo_id!, user_id: me, data: photo });
    await tx.insert(reviews).values({ ...values, id, user_id: me, photo_id });
  });
  return id;
}

/** The review, if it belongs to this user. */
async function ownReview(me: string, id: string) {
  const db = await getDb();
  const [r] = await db.select({ user_id: reviews.user_id, photo_id: reviews.photo_id }).from(reviews).where(eq(reviews.id, id));
  if (!r) throw new HttpError(404, 'ไม่พบรีวิว');
  if (r.user_id !== me) throw new HttpError(403, 'แก้ไขได้เฉพาะรีวิวของตัวเอง');
  return r;
}

export async function setReviewTier(me: string, id: string, tier: Tier | null) {
  await ownReview(me, id);
  await (await getDb()).update(reviews).set({ tier }).where(and(eq(reviews.id, id), eq(reviews.user_id, me)));
}

export async function deleteReview(me: string, id: string) {
  const { photo_id } = await ownReview(me, id);
  await (await getDb()).transaction(async (tx) => {
    await tx.delete(reviews).where(and(eq(reviews.id, id), eq(reviews.user_id, me)));
    if (photo_id) await tx.delete(photos).where(and(eq(photos.id, photo_id), eq(photos.user_id, me)));
  });
}

export async function getPhoto(id: string): Promise<Buffer | null> {
  const [p] = await (await getDb()).select({ data: photos.data }).from(photos).where(eq(photos.id, id));
  return p?.data ?? null;
}

export async function listComments(reviewId: string) {
  const rows = await (await getDb())
    .select({
      id: comments.id,
      body: comments.body,
      created_at: comments.created_at,
      user_id: comments.user_id,
      profiles: { handle: users.handle, display_name: users.display_name, hue: users.hue },
    })
    .from(comments)
    .innerJoin(users, eq(users.id, comments.user_id))
    .where(eq(comments.review_id, reviewId))
    .orderBy(comments.created_at);
  return rows;
}

/** Keeps only this user's own reviews; other slots become empty. */
export async function saveTopList(me: string, n: number, ids: unknown) {
  if (n !== 3 && n !== 5) throw new HttpError(404, 'ไม่พบข้อมูล');
  if (!Array.isArray(ids) || ids.length > n || !ids.every((v) => v === null || isUuid(v))) throw bad('ลิสต์');
  const db = await getDb();
  const wanted = ids.filter((v) => v !== null);
  const own = wanted.length
    ? await db.select({ id: reviews.id }).from(reviews).where(and(eq(reviews.user_id, me), inArray(reviews.id, wanted)))
    : [];
  const allowed = new Set(own.map((r) => r.id));
  const review_ids = ids.map((v: string | null) => (v && allowed.has(v) ? v : null));
  await db.insert(topLists).values({ user_id: me, n, review_ids }).onDuplicateKeyUpdate({ set: { review_ids } });
}

/** Runs an insert that points at another row; a missing target becomes a 404 and a repeat is ignored. */
export async function link(insert: Promise<unknown>) {
  try {
    await insert;
  } catch (e) {
    const code = (((e as Error).cause ?? e) as { code?: string }).code;
    if (code === 'ER_DUP_ENTRY') return;
    if (code === 'ER_NO_REFERENCED_ROW_2' || code === 'ER_NO_REFERENCED_ROW') throw new HttpError(404, 'ไม่พบข้อมูล');
    throw e;
  }
}
