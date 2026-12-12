import { getDb } from '@/db';
import { comments } from '@/db/schema';
import { requireUser } from '@/server/auth';
import { readJson, route, text, uuidOr404 } from '@/server/http';
import { link, listComments } from '@/server/reviews';

type Ctx = RouteContext<'/api/reviews/[id]/comments'>;

export const GET = route(async (_req, { params }: Ctx) => listComments(uuidOr404((await params).id)));

export const POST = route(async (req, { params }: Ctx) => {
  const me = await requireUser();
  const review_id = uuidOr404((await params).id);
  const body = text((await readJson(req)).body, 'คอมเมนต์', 200, 1);
  await link((await getDb()).insert(comments).values({ review_id, user_id: me.id, body }));
});
