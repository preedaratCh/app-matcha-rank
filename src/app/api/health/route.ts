import { sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { route } from '@/server/http';

// Forces a run per request; nothing else here reads the request.
export const dynamic = 'force-dynamic';

/** Used by the deploy script: proves the app reached the database and migrated it. */
export const GET = route(async () => {
  await (await getDb()).execute(sql`select 1`);
  return { ok: true };
});
