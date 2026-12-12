import { requireUser } from '@/server/auth';
import { readJson, route, uuidOr404 } from '@/server/http';
import { deleteReview, getReview, parseTier, setReviewTier } from '@/server/reviews';

type Ctx = RouteContext<'/api/reviews/[id]'>;

/** The review, or null when there is none. */
export const GET = route(async (_req, { params }: Ctx) => getReview(uuidOr404((await params).id)));

export const PATCH = route(async (req, { params }: Ctx) => {
  const me = await requireUser();
  await setReviewTier(me.id, uuidOr404((await params).id), parseTier((await readJson(req)).tier));
});

export const DELETE = route(async (_req, { params }: Ctx) => {
  const me = await requireUser();
  await deleteReview(me.id, uuidOr404((await params).id));
});
