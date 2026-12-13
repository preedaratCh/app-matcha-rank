// The database, defined in code. After changing this file run `npm run db:generate`
// and commit the SQL it writes to drizzle/. The app applies new migrations when it starts.
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { char, check, customType, datetime, decimal, index, int, mysqlEnum, mysqlTable, primaryKey, smallint, varchar, type AnyMySqlColumn } from 'drizzle-orm/mysql-core';
import { DRINKS, TIERS, type Drink } from '../lib/constants.ts';

/** MySQL returns JSON columns parsed; MariaDB stores them as text and returns a string. */
const json = customType<{ data: unknown; driverData: unknown }>({
  dataType: () => 'json',
  toDriver: (v) => JSON.stringify(v),
  fromDriver: (v) => (typeof v === 'string' ? JSON.parse(v) : v),
});
const mediumblob = customType<{ data: Buffer }>({ dataType: () => 'mediumblob' });

const uuid = (name: string) => char(name, { length: 36 });
const id = () => uuid('id').primaryKey().$defaultFn(() => randomUUID());
const score = (name: string) => decimal(name, { precision: 2, scale: 1, mode: 'number' });
/** Set by the app, in UTC, so it does not depend on the database server's time zone. */
const createdAt = () => datetime('created_at', { mode: 'date', fsp: 3 }).notNull().$defaultFn(() => new Date());

export const users = mysqlTable('users', {
  id: id(),
  /** Private, like the password hash: never select these two for an API response. */
  email: varchar('email', { length: 254 }).unique(),
  password_hash: varchar('password_hash', { length: 255 }),
  handle: varchar('handle', { length: 24 }).notNull().unique(),
  display_name: varchar('display_name', { length: 40 }).notNull(),
  bio: varchar('bio', { length: 120 }).notNull().default(''),
  hue: smallint('hue').notNull().default(120),
  /** Whose invite link they signed up through, if anyone's. */
  invited_by: uuid('invited_by').references((): AnyMySqlColumn => users.id, { onDelete: 'set null' }),
  created_at: createdAt(),
});

const userId = (name = 'user_id') => uuid(name).notNull().references(() => users.id, { onDelete: 'cascade' });

/** The LINE, Google or Facebook account a user signs in with. */
export const accounts = mysqlTable(
  'accounts',
  {
    provider: mysqlEnum('provider', ['line', 'google', 'facebook']).notNull(),
    provider_id: varchar('provider_id', { length: 191 }).notNull(),
    user_id: userId(),
    created_at: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.provider, t.provider_id] })],
);

export const sessions = mysqlTable(
  'sessions',
  {
    /** SHA-256 of the cookie, so a leaked table cannot be used to sign in. */
    token_hash: char('token_hash', { length: 64 }).primaryKey(),
    user_id: userId(),
    expires_at: datetime('expires_at', { mode: 'date' }).notNull(),
  },
  (t) => [index('sessions_expires_idx').on(t.expires_at)],
);

/** Photos live in the database because a deploy replaces every file on the web host. */
export const photos = mysqlTable('photos', {
  id: id(),
  user_id: userId(),
  data: mediumblob('data').notNull(),
  created_at: createdAt(),
});

export const reviews = mysqlTable(
  'reviews',
  {
    id: id(),
    user_id: userId(),
    kind: mysqlEnum('kind', ['cafe', 'powder']).notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    menu: varchar('menu', { length: 80 }).notNull().default(''),
    drink: mysqlEnum('drink', [...DRINKS] as [Drink, ...Drink[]]).notNull(),
    price: int('price'),
    link: varchar('link', { length: 1000 }),
    umami: score('umami').notNull(),
    strong: score('strong').notNull(),
    aroma: score('aroma').notNull(),
    color: score('color').notNull(),
    value: score('value').notNull(),
    vibe: score('vibe'),
    sweet: smallint('sweet'),
    milk: varchar('milk', { length: 30 }).notNull().default(''),
    grade: varchar('grade', { length: 20 }).notNull().default(''),
    tags: json('tags').$type<string[]>().notNull(),
    body: varchar('body', { length: 240 }).notNull().default(''),
    photo_id: uuid('photo_id').references(() => photos.id, { onDelete: 'set null' }),
    tier: mysqlEnum('tier', TIERS),
    created_at: createdAt(),
  },
  (t) => [
    index('reviews_created_idx').on(t.created_at),
    index('reviews_user_idx').on(t.user_id, t.created_at),
    check('reviews_scores', sql`${t.umami} between 1 and 5 and ${t.strong} between 1 and 5 and ${t.aroma} between 1 and 5 and ${t.color} between 1 and 5 and ${t.value} between 1 and 5`),
  ],
);

const reviewId = () => uuid('review_id').notNull().references(() => reviews.id, { onDelete: 'cascade' });

export const likes = mysqlTable('likes', { user_id: userId(), review_id: reviewId(), created_at: createdAt() }, (t) => [
  primaryKey({ columns: [t.user_id, t.review_id] }),
]);

export const comments = mysqlTable(
  'comments',
  { id: id(), review_id: reviewId(), user_id: userId(), body: varchar('body', { length: 200 }).notNull(), created_at: createdAt() },
  (t) => [index('comments_review_idx').on(t.review_id, t.created_at)],
);

export const follows = mysqlTable(
  'follows',
  { follower_id: userId('follower_id'), followee_id: userId('followee_id'), created_at: createdAt() },
  (t) => [primaryKey({ columns: [t.follower_id, t.followee_id] })],
);

/** Top 3 / Top 5: one row per user and list size; slots may be empty (null). */
export const topLists = mysqlTable(
  'top_lists',
  { user_id: userId(), n: smallint('n').notNull(), review_ids: json('review_ids').$type<(string | null)[]>().notNull() },
  (t) => [primaryKey({ columns: [t.user_id, t.n] })],
);
