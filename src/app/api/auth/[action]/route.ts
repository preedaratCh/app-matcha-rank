import { signIn, signInDemo, signOut, signUp } from '@/server/auth';
import { HttpError, readJson, route } from '@/server/http';
import { signInLiff } from '@/server/oauth';

export const POST = route(async (req, { params }: RouteContext<'/api/auth/[action]'>) => {
  const { action } = await params;
  if (action === 'login') await signIn(req, await readJson(req));
  else if (action === 'signup') await signUp(req, await readJson(req));
  else if (action === 'liff') await signInLiff(await readJson(req));
  else if (action === 'demo') await signInDemo();
  else if (action === 'logout') await signOut();
  else throw new HttpError(404, 'ไม่พบข้อมูล');
});
