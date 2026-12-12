import { NextResponse } from 'next/server';
import { finishSignIn, isProvider, pageUrl, SignInError } from '@/server/oauth';

/** Where the provider sends the browser back to. Always ends on a page, never on an error body. */
export async function GET(req: Request, { params }: RouteContext<'/api/oauth/[provider]/callback'>) {
  const { provider } = await params;
  const query = new URL(req.url).searchParams;
  if (query.get('error')) return NextResponse.redirect(pageUrl('/login?error=cancelled'));
  try {
    if (!isProvider(provider)) throw new Error('unknown provider');
    await finishSignIn(provider, query);
  } catch (e) {
    console.error('social sign-in failed:', (e as Error).message);
    return NextResponse.redirect(pageUrl(`/login?error=${e instanceof SignInError ? e.reason : 'failed'}`));
  }
  return NextResponse.redirect(pageUrl('/'));
}
