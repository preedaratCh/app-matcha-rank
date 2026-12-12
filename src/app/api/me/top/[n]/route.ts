import { requireUser } from '@/server/auth';
import { readJson, route } from '@/server/http';
import { saveTopList } from '@/server/reviews';

export const PUT = route(async (req, { params }: RouteContext<'/api/me/top/[n]'>) => {
  const me = await requireUser();
  await saveTopList(me.id, Number((await params).n), (await readJson(req)).review_ids);
});
