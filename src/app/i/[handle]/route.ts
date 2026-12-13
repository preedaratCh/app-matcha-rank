import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { INVITE_COOKIE } from '@/lib/invite';
import { HANDLE_RE } from '@/server/auth';

/**
 * An invite link: remembers who sent it for a week, then opens the site.
 * The account created next in this browser counts as theirs.
 */
export async function GET(_req: Request, ctx: RouteContext<'/i/[handle]'>) {
  const handle = decodeURIComponent((await ctx.params).handle).toLowerCase();
  if (HANDLE_RE.test(handle)) (await cookies()).set(INVITE_COOKIE, handle, { path: '/', maxAge: 7 * 86400, sameSite: 'lax' });
  redirect('/');
}
