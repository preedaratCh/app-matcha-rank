import { GREENS, SCORE_KEYS } from './constants';
import { milkLabel, type Dict } from './i18n';
import type { Review } from './types';

export const f1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

export const scoreOf = (r: Pick<Review, 'umami' | 'strong' | 'aroma' | 'color' | 'value'>) =>
  SCORE_KEYS.reduce((a, k) => a + Number(r[k]), 0) / SCORE_KEYS.length;

export const greenFor = (colorScore: number) =>
  GREENS[Math.max(0, Math.min(4, Math.round(Number(colorScore)) - 1))];

export function hostOf(url: string) {
  try {
    const host = new URL(url).hostname;
    // Links back to this site show its name, not its address.
    return host === new URL(siteUrl()).hostname ? 'Matcha Rank' : host.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Only http(s) links are ever rendered as hrefs. */
export const safeLink = (u: string | null | undefined) => (u && /^https?:\/\//i.test(u) ? u : null);

export const photoUrl = (id: string | null | undefined) => (id ? `/api/photos/${id}` : null);

/**
 * A name from the address. Pages get route params still encoded and route handlers get them
 * decoded, so decode once where that works and keep the text as it is where it does not.
 */
export function decodeParam(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** The page of a café or powder: one per name and kind, as in the ranking. */
export const placeHref = (kind: 'cafe' | 'powder', name: string) => `/place/${kind}/${encodeURIComponent(name.trim())}`;

export const siteUrl = () =>
  process.env.NEXT_PUBLIC_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');

/** "Iced oat latte · ฿120 · 25% sweet · Oat milk" in the reader's language. */
export const metaLine = (t: Dict, r: Pick<Review, 'menu' | 'drink' | 'price' | 'sweet' | 'milk' | 'grade'>) =>
  [r.menu || t.drinks[r.drink], r.price ? t.detail.baht(r.price) : '', r.sweet != null ? t.sweet(r.sweet) : '', r.milk ? milkLabel(t, r.milk) : '', r.grade]
    .filter(Boolean)
    .join(' · ');
