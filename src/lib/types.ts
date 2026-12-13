import type { Drink, ScoreKey, Tier } from './constants';

export type Profile = {
  id: string;
  handle: string;
  display_name: string;
  bio: string;
  hue: number;
};

export type Review = {
  id: string;
  user_id: string;
  kind: 'cafe' | 'powder';
  name: string;
  menu: string;
  drink: Drink;
  price: number | null;
  link: string | null;
  umami: number;
  strong: number;
  aroma: number;
  color: number;
  value: number;
  vibe: number | null;
  sweet: number | null;
  milk: string;
  grade: string;
  tags: string[];
  body: string;
  photo_id: string | null;
  tier: Tier | null;
  created_at: string;
};

/** A review with its author and counts. */
export type FeedReview = Review & {
  score: number;
  handle: string;
  display_name: string;
  hue: number;
  like_count: number;
  comment_count: number;
};

export type PlaceRanking = {
  name: string;
  kind: 'cafe' | 'powder';
  drink: Drink;
  color: number;
  link: string | null;
  score: number;
  vibe: number | null;
  review_count: number;
};

/** One café or powder: every review of it, and what they add up to. */
export type PlaceDetail = {
  name: string;
  kind: 'cafe' | 'powder';
  /** Place in the overall ranking, from 1; null when it is not in the top 50. */
  rank: number | null;
  score: number;
  /** Average of each score; vibe is null when nobody rated it. */
  scores: Record<ScoreKey, number> & { vibe: number | null };
  review_count: number;
  drink: Drink;
  color: number;
  photo_id: string | null;
  link: string | null;
  /** Average price paid, rounded; null when nobody gave one. */
  price: number | null;
  /** What people ordered or bought, most common first. Empty menus count as the drink type. */
  menus: { menu: string | null; drink: Drink; n: number }[];
  tags: { tag: string; n: number }[];
  reviews: FeedReview[];
};

export type ProfileStats = {
  id: string;
  review_count: number;
  follower_count: number;
  following_count: number;
  like_count: number;
  /** People who signed up through this user's invite link. */
  invite_count: number;
  /** Whether this user signed up through someone's invite link. */
  invited: boolean;
};

export type Comment = {
  id: string;
  body: string;
  created_at: string;
  user_id: string;
  profiles: Pick<Profile, 'handle' | 'display_name' | 'hue'> | null;
};
