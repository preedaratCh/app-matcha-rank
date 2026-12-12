import { GREENS, SCORE_KEYS } from './constants';
import type { Review } from './types';

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const f1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

export const scoreOf = (r: Pick<Review, 'umami' | 'strong' | 'aroma' | 'color' | 'value'>) =>
  SCORE_KEYS.reduce((a, k) => a + Number(r[k]), 0) / SCORE_KEYS.length;

export const greenFor = (colorScore: number) =>
  GREENS[Math.max(0, Math.min(4, Math.round(Number(colorScore)) - 1))];

export function ago(iso: string) {
  const h = (Date.now() - new Date(iso).getTime()) / 3600e3;
  if (h < 1) return 'เมื่อกี้';
  if (h < 24) return `${Math.floor(h)} ชม.`;
  return `${Math.floor(h / 24)} วัน`;
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Only http(s) links are ever rendered as hrefs. */
export const safeLink = (u: string | null | undefined) => (u && /^https?:\/\//i.test(u) ? u : null);

export const photoUrl = (path: string | null | undefined) =>
  path ? `${SUPABASE_URL}/storage/v1/object/public/photos/${path}` : null;

export const siteUrl = () =>
  process.env.NEXT_PUBLIC_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');

export const metaLine = (r: Pick<Review, 'menu' | 'price' | 'sweet' | 'milk' | 'grade'> & { drinkLabel: string }) =>
  [r.menu || r.drinkLabel, r.price ? `${r.price} บาท` : '', r.sweet != null ? `หวาน ${r.sweet}%` : '', r.milk, r.grade]
    .filter(Boolean)
    .join(' · ');
