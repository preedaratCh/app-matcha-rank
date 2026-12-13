import { decodeParam } from '@/lib/format';
import { HttpError, route } from '@/server/http';
import { getPlace } from '@/server/reviews';

export const GET = route(async (_req, { params }: RouteContext<'/api/places/[kind]/[name]'>) => {
  const { kind, name } = await params;
  const place = await getPlace(kind, decodeParam(name));
  if (!place) throw new HttpError(404, 'ไม่พบข้อมูล');
  return place;
});
