import type { ProfileStats, Review } from './types';

type Rs = Pick<Review, 'name' | 'drink' | 'kind'>[];
type St = Pick<ProfileStats, 'invite_count' | 'invited'> | null;

/** Names and goals are in the dictionaries (src/lib/i18n.ts), under `badges[id]`. */
export const BADGES: { id: string; earned: (rs: Rs, st: St) => boolean }[] = [
  { id: 'first', earned: (rs) => rs.length >= 1 },
  { id: 'explorer', earned: (rs) => new Set(rs.map((r) => r.name.trim().toLowerCase())).size >= 5 },
  { id: 'purist', earned: (rs) => rs.filter((r) => r.drink === 'usucha' || r.drink === 'koicha').length >= 2 },
  { id: 'berry', earned: (rs) => rs.some((r) => r.drink === 'strawberry') },
  { id: 'brewer', earned: (rs) => rs.filter((r) => r.kind === 'powder').length >= 2 },
  { id: 'roasty', earned: (rs) => rs.some((r) => r.drink === 'hojicha') },
  { id: 'regular', earned: (rs) => rs.length >= 10 },
  { id: 'host', earned: (_, st) => (st?.invite_count ?? 0) >= 1 },
  { id: 'guest', earned: (_, st) => !!st?.invited },
];
