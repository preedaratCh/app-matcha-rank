import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { likes } from '@/db/schema';
import { requireUser } from '@/server/auth';
import { route, uuidOr404 } from '@/server/http';
import { link } from '@/server/reviews';

type Ctx = RouteContext<'/api/reviews/[id]/like'>;

export const PUT = route(async (_req, { params }: Ctx) => {
  const me = await requireUser();
  const review_id = uuidOr404((await params).id);
  await link((await getDb()).insert(likes).values({ user_id: me.id, review_id }));
});

export const DELETE = route(async (_req, { params }: Ctx) => {
  const me = await requireUser();
  const review_id = uuidOr404((await params).id);
  await (await getDb()).delete(likes).where(and(eq(likes.user_id, me.id), eq(likes.review_id, review_id)));
});
