import type { Metadata } from 'next';
import { ProfileView } from '@/components/ProfileView';

export async function generateMetadata({ params }: PageProps<'/u/[handle]'>): Promise<Metadata> {
  const { handle } = await params;
  return { title: `@${decodeURIComponent(handle)}`, description: `Top 3 และรีวิวมัทฉะของ @${decodeURIComponent(handle)} บน Matcha Rank` };
}

export default async function ProfilePage({ params }: PageProps<'/u/[handle]'>) {
  const { handle } = await params;
  return <ProfileView handle={decodeURIComponent(handle)} />;
}
