import type { Metadata } from 'next';
import { ProfileView } from '@/components/ProfileView';
import { serverLang } from '@/lib/lang.server';

export async function generateMetadata({ params }: PageProps<'/u/[handle]'>): Promise<Metadata> {
  const [{ handle }, { t }] = await Promise.all([params, serverLang()]);
  const h = decodeURIComponent(handle);
  return { title: `@${h}`, description: t.meta.profile(h) };
}

export default async function ProfilePage({ params }: PageProps<'/u/[handle]'>) {
  const { handle } = await params;
  return <ProfileView handle={decodeURIComponent(handle)} />;
}
