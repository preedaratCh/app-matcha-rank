'use client';

import { supabase } from './supabase';
import type { Comment, FeedReview, PlaceRanking, Profile, ProfileStats, Review } from './types';

const sb = () => supabase();

function check<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data as T;
}

export type FeedQuery = {
  filter: 'all' | 'follow' | 'cafe' | 'powder' | 'mine';
  sort: 'new' | 'top' | 'hot';
  q: string;
  tag: string | null;
  me: string | null;
  following: string[];
};

export async function fetchFeed(f: FeedQuery, limit = 40): Promise<FeedReview[]> {
  let q = sb().from('review_feed').select('*');
  if (f.filter === 'cafe' || f.filter === 'powder') q = q.eq('kind', f.filter);
  if (f.filter === 'mine') q = q.eq('user_id', f.me ?? '00000000-0000-0000-0000-000000000000');
  if (f.filter === 'follow') q = q.in('user_id', f.following.length ? f.following : ['00000000-0000-0000-0000-000000000000']);
  if (f.tag) q = q.contains('tags', [f.tag]);
  // Strip characters that have meaning in PostgREST filter syntax.
  const term = f.q.replace(/[,()%*\\:."']/g, ' ').trim();
  if (term) q = q.or(['name', 'menu', 'body', 'handle', 'display_name'].map((c) => `${c}.ilike.*${term}*`).join(','));
  q = f.sort === 'top' ? q.order('score', { ascending: false }) : f.sort === 'hot' ? q.order('like_count', { ascending: false }) : q;
  return check(await q.order('created_at', { ascending: false }).limit(limit));
}

export const fetchReview = async (id: string): Promise<FeedReview | null> =>
  check(await sb().from('review_feed').select('*').eq('id', id).maybeSingle());

export const fetchUserReviews = async (userId: string): Promise<FeedReview[]> =>
  check(await sb().from('review_feed').select('*').eq('user_id', userId).order('created_at', { ascending: false }));

export const fetchRankings = async (kind: 'all' | 'cafe' | 'powder'): Promise<PlaceRanking[]> => {
  let q = sb().from('place_rankings').select('*');
  if (kind !== 'all') q = q.eq('kind', kind);
  return check(await q.order('score', { ascending: false }).order('review_count', { ascending: false }).limit(50));
};

export const fetchProfileByHandle = async (handle: string): Promise<Profile | null> =>
  check(await sb().from('profiles').select('id, handle, display_name, bio, hue').eq('handle', handle).maybeSingle());

export const fetchStats = async (id: string): Promise<ProfileStats | null> =>
  check(await sb().from('profile_stats').select('*').eq('id', id).maybeSingle());

export async function fetchMyLikes(me: string): Promise<Set<string>> {
  const rows = check(await sb().from('likes').select('review_id').eq('user_id', me));
  return new Set((rows as { review_id: string }[]).map((r) => r.review_id));
}

export async function fetchFollowing(me: string): Promise<string[]> {
  const rows = check(await sb().from('follows').select('followee_id').eq('follower_id', me));
  return (rows as { followee_id: string }[]).map((r) => r.followee_id);
}

export async function setLike(me: string, reviewId: string, on: boolean) {
  if (on) {
    const { error } = await sb().from('likes').upsert({ user_id: me, review_id: reviewId }, { ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  } else check(await sb().from('likes').delete().eq('user_id', me).eq('review_id', reviewId));
}

export async function setFollow(me: string, other: string, on: boolean) {
  if (on) {
    const { error } = await sb().from('follows').upsert({ follower_id: me, followee_id: other }, { ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  } else check(await sb().from('follows').delete().eq('follower_id', me).eq('followee_id', other));
}

export const fetchComments = async (reviewId: string): Promise<Comment[]> =>
  check<unknown>(
    await sb()
      .from('comments')
      .select('id, body, created_at, user_id, profiles(handle, display_name, hue)')
      .eq('review_id', reviewId)
      .order('created_at'),
  ) as Comment[];

export const addComment = async (me: string, reviewId: string, body: string) =>
  check(await sb().from('comments').insert({ user_id: me, review_id: reviewId, body }));

export const deleteComment = async (id: string) => check(await sb().from('comments').delete().eq('id', id));

/** Deletes the review, then its photo, which would otherwise stay reachable at its public URL. */
export async function deleteReview(r: Pick<Review, 'id' | 'photo_path'>) {
  check(await sb().from('reviews').delete().eq('id', r.id));
  if (r.photo_path) {
    const { error } = await sb().storage.from('photos').remove([r.photo_path]);
    if (error) console.error('photo delete failed', error);
  }
}

export const setTier = async (id: string, tier: Review['tier']) => check(await sb().from('reviews').update({ tier }).eq('id', id));

export async function fetchTopList(userId: string, n: 3 | 5): Promise<(string | null)[]> {
  const row = check(await sb().from('top_lists').select('review_ids').eq('user_id', userId).eq('n', n).maybeSingle()) as { review_ids: (string | null)[] } | null;
  return row?.review_ids ?? [];
}

export const saveTopList = async (me: string, n: 3 | 5, ids: (string | null)[]) =>
  check(await sb().from('top_lists').upsert({ user_id: me, n, review_ids: ids, updated_at: new Date().toISOString() }));

export const updateProfile = async (me: string, p: Pick<Profile, 'display_name' | 'bio'>) =>
  check(await sb().from('profiles').update(p).eq('id', me));

export type NewReview = Omit<Review, 'id' | 'created_at' | 'photo_path'>;

/** Resizes the photo in the browser, uploads it to the user's own folder, then saves the review. */
export async function createReview(me: string, r: NewReview, photo: Blob | null): Promise<string> {
  let photo_path: string | null = null;
  if (photo) {
    photo_path = `${me}/${crypto.randomUUID()}.jpg`;
    const { error } = await sb().storage.from('photos').upload(photo_path, photo, { contentType: 'image/jpeg' });
    if (error) throw new Error(error.message);
  }
  const row = check(await sb().from('reviews').insert({ ...r, photo_path }).select('id').single()) as { id: string };
  return row.id;
}

export async function shrinkPhoto(file: File, max = 1200): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = url;
    });
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), 'image/jpeg', 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}
