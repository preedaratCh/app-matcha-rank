import { currentUser, requireUser } from '@/server/auth';
import { HttpError, route } from '@/server/http';
import { MAX_PHOTO, createReview, listReviews } from '@/server/reviews';

export const GET = route(async (req) => {
  const me = await currentUser();
  return listReviews(new URL(req.url).searchParams, me?.id ?? null);
});

/** Multipart: `review` holds the fields as JSON, `photo` is an optional JPEG. */
export const POST = route(async (req) => {
  const me = await requireUser();
  // Checked before the body is read into memory.
  const length = Number(req.headers.get('content-length'));
  if (!length || length > MAX_PHOTO + 64 * 1024) throw new HttpError(413, 'รูปใหญ่เกินไป');
  const form = await req.formData().catch(() => null);
  const photo = form?.get('photo');
  let input: unknown = null;
  try {
    input = JSON.parse(String(form?.get('review')));
  } catch {}
  if (!input || typeof input !== 'object') throw new HttpError(400, 'ข้อมูลไม่ถูกต้อง');
  const id = await createReview(me.id, input as Record<string, unknown>, photo instanceof File ? Buffer.from(await photo.arrayBuffer()) : null);
  return { id };
});
