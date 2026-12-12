import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { users } from '@/db/schema';
import { profileColumns } from '@/server/auth';
import { route } from '@/server/http';

/** The public profile for ?handle=, or null. */
export const GET = route(async (req) => {
  const handle = new URL(req.url).searchParams.get('handle')?.toLowerCase() ?? '';
  const [p] = await (await getDb()).select(profileColumns).from(users).where(eq(users.handle, handle));
  return p ?? null;
});
