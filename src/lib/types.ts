import type { Drink, Tier } from './constants';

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
