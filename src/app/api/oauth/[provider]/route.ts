import { NextResponse } from 'next/server';
import { beginSignIn, isProvider, isReady, pageUrl } from '@/server/oauth';

/** Sends the browser to the provider's sign-in page. */
export async function GET(req: Request, { params }: RouteContext<'/api/oauth/[provider]'>) {
  const { provider } = await params;
  if (!isProvider(provider) || !isReady(provider)) return NextResponse.redirect(pageUrl('/login?error=setup'));
  return NextResponse.redirect(await beginSignIn(provider, new URL(req.url).searchParams.has('stay')));
}
