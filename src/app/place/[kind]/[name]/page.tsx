import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlaceView } from '@/components/PlaceView';
import { Page } from '@/components/ui';
import { decodeParam, f1 } from '@/lib/format';
import { serverLang } from '@/lib/lang.server';
import { getPublicPlace } from '@/lib/server';

export async function generateMetadata({ params }: PageProps<'/place/[kind]/[name]'>): Promise<Metadata> {
  const { kind, name } = await params;
  const [p, { t }] = await Promise.all([getPublicPlace(kind, decodeParam(name)), serverLang()]);
  if (!p) return { title: t.notFound.title };
  const title = `${p.name} · ${f1(p.score)}/5`;
  const description = t.meta.place(p.name, f1(p.score), p.review_count);
  return { title, description, openGraph: { title, description }, twitter: { card: 'summary', title, description } };
}

export default async function PlacePage({ params }: PageProps<'/place/[kind]/[name]'>) {
  const { kind, name } = await params;
  const place = await getPublicPlace(kind, decodeParam(name));
  if (!place) notFound();
  return (
    <Page className="pl">
      <PlaceView key={`${place.kind}/${place.name}`} initial={place} />
    </Page>
  );
}
