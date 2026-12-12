import { HttpError, route, uuidOr404 } from '@/server/http';
import { getPhoto } from '@/server/reviews';

export const GET = route(async (_req, { params }: RouteContext<'/api/photos/[id]'>) => {
  const data = await getPhoto(uuidOr404((await params).id));
  if (!data) throw new HttpError(404, 'ไม่พบรูป');
  // Cached for a day, not forever, so a deleted photo disappears from caches too.
  return new Response(new Uint8Array(data), {
    headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=86400' },
  });
});
