import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { topLists } from '@/db/schema';
import { route, uuidOr404 } from '@/server/http';

export const GET = route(async (_req, { params }: RouteContext<'/api/users/[id]/top/[n]'>) => {
  const { id, n } = await params;
  const [row] = await (await getDb())
    .select({ review_ids: topLists.review_ids })
    .from(topLists)
    .where(and(eq(topLists.user_id, uuidOr404(id)), eq(topLists.n, n === '5' ? 5 : 3)));
  return row?.review_ids ?? [];
});
