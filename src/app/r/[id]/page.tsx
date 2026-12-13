import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ReviewDetail } from '@/components/ReviewDetail';
import { Page } from '@/components/ui';
import { DRINKS } from '@/lib/constants';
import { f1 } from '@/lib/format';
import { getPublicReview } from '@/lib/server';

export async function generateMetadata({ params }: PageProps<'/r/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const r = await getPublicReview(id);
  if (!r) return { title: 'ไม่พบรีวิว' };
  const title = `${r.name} ${f1(r.score)}/5 โดย @${r.handle}`;
  const description = [r.menu || DRINKS[r.drink], r.body].filter(Boolean).join(' · ');
  return { title, description, openGraph: { title, description, type: 'article' }, twitter: { card: 'summary_large_image', title, description } };
}

export default async function ReviewPage({ params }: PageProps<'/r/[id]'>) {
  const { id } = await params;
  if (!(await getPublicReview(id))) notFound();
  return (
    <Page className="page-card">
      <ReviewDetail id={id} />
    </Page>
  );
}
