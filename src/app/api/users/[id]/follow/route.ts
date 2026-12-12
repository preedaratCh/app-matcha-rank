import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { follows } from '@/db/schema';
import { requireUser } from '@/server/auth';
import { HttpError, route, uuidOr404 } from '@/server/http';
import { link } from '@/server/reviews';

type Ctx = RouteContext<'/api/users/[id]/follow'>;

export const PUT = route(async (_req, { params }: Ctx) => {
  const me = await requireUser();
  const followee_id = uuidOr404((await params).id);
  if (followee_id === me.id) throw new HttpError(400, 'ติดตามตัวเองไม่ได้');
  await link((await getDb()).insert(follows).values({ follower_id: me.id, followee_id }));
});

export const DELETE = route(async (_req, { params }: Ctx) => {
  const me = await requireUser();
  const followee_id = uuidOr404((await params).id);
  await (await getDb()).delete(follows).where(and(eq(follows.follower_id, me.id), eq(follows.followee_id, followee_id)));
});
