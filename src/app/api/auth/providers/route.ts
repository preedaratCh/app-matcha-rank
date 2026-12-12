import { PROVIDERS } from '@/lib/constants';
import { demoEnabled } from '@/server/auth';
import { route } from '@/server/http';
import { isReady, liffId } from '@/server/oauth';

export const dynamic = 'force-dynamic';

/** Which sign-in buttons to show. In development all of them appear, so the page can be designed without keys. */
export const GET = route(async () => ({
  providers: PROVIDERS.filter((p) => process.env.NODE_ENV !== 'production' || isReady(p)),
  demo: demoEnabled(),
  liffId: liffId(),
}));
