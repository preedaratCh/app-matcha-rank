import type { Review } from './types';

type Rs = Pick<Review, 'name' | 'drink' | 'kind'>[];

/** Names and goals are in the dictionaries (src/lib/i18n.ts), under `badges[id]`. */
export const BADGES: { id: string; earned: (rs: Rs) => boolean }[] = [
  { id: 'first', earned: (rs) => rs.length >= 1 },
  { id: 'explorer', earned: (rs) => new Set(rs.map((r) => r.name.trim().toLowerCase())).size >= 5 },
  { id: 'purist', earned: (rs) => rs.filter((r) => r.drink === 'usucha' || r.drink === 'koicha').length >= 2 },
  { id: 'berry', earned: (rs) => rs.some((r) => r.drink === 'strawberry') },
  { id: 'brewer', earned: (rs) => rs.filter((r) => r.kind === 'powder').length >= 2 },
  { id: 'roasty', earned: (rs) => rs.some((r) => r.drink === 'hojicha') },
  { id: 'regular', earned: (rs) => rs.length >= 10 },
];
