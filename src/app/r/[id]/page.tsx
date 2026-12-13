import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ReviewDetail } from '@/components/ReviewDetail';
import { Page } from '@/components/ui';
import { f1 } from '@/lib/format';
import { serverLang } from '@/lib/lang.server';
import { getPublicReview } from '@/lib/server';

export async function generateMetadata({ params }: PageProps<'/r/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const [r, { t }] = await Promise.all([getPublicReview(id), serverLang()]);
  if (!r) return { title: t.meta.reviewNotFound };
  const title = t.meta.reviewTitle(r.name, f1(r.score), r.handle);
  const description = [r.menu || t.drinks[r.drink], r.body].filter(Boolean).join(' · ');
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
