import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { comments } from '@/db/schema';
import { requireUser } from '@/server/auth';
import { HttpError, route, uuidOr404 } from '@/server/http';

export const DELETE = route(async (_req, { params }: RouteContext<'/api/comments/[id]'>) => {
  const me = await requireUser();
  const id = uuidOr404((await params).id);
  const [done] = await (await getDb()).delete(comments).where(and(eq(comments.id, id), eq(comments.user_id, me.id)));
  if (!done.affectedRows) throw new HttpError(404, 'ไม่พบคอมเมนต์ของคุณ');
});
