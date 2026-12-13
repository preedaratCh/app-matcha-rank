'use client';

import type { Provider } from './constants';
import { DICTS, LANG_COOKIE, asLang } from './i18n';
import type { Comment, FeedReview, PlaceDetail, PlaceRanking, Profile, ProfileStats, Review } from './types';

/** The language picked on this device, from the same cookie the server reads. */
const pageLang = () => asLang(new RegExp(`(?:^|;\\s*)${LANG_COOKIE}=([^;]+)`).exec(document.cookie)?.[1]);

async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  const res = await fetch(`/api/${path}`, {
    method,
    headers: body !== undefined && !form ? { 'Content-Type': 'application/json' } : undefined,
    body: form ? body : body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? DICTS[pageLang()].common.offline);
  return data as T;
}

/** The sign-in buttons to show; `demo` is true only in development, `liffId` is null until LIFF is set up. */
export const fetchProviders = () => api<{ providers: Provider[]; demo: boolean; liffId: string | null }>('GET', 'auth/providers');
export const signInDemo = () => api('POST', 'auth/demo');
/** Signs in with the access token that LINE gave the LIFF app. */
export const signInLiff = (access_token: string) => api('POST', 'auth/liff', { access_token });
export const signOut = () => api('POST', 'auth/logout');

/** The signed-in user with the ids they like and follow, or null. */
export const fetchMe = () => api<{ profile: Profile; likes: string[]; following: string[] } | null>('GET', 'me');

export type FeedQuery = {
  /** `follow` and `mine` use the signed-in user and are empty without one. */
  filter: 'all' | 'follow' | 'cafe' | 'powder' | 'mine';
  sort: 'new' | 'top' | 'hot';
  q: string;
  tag: string | null;
};

export const fetchFeed = ({ filter, sort, q, tag }: FeedQuery, limit = 40) =>
  api<FeedReview[]>('GET', `reviews?${new URLSearchParams({ filter, sort, q, limit: String(limit), ...(tag ? { tag } : {}) })}`);

export const fetchReview = (id: string) => api<FeedReview | null>('GET', `reviews/${id}`);

export const fetchUserReviews = (userId: string) => api<FeedReview[]>('GET', `reviews?user=${userId}&limit=500`);

export const fetchPlace = (kind: 'cafe' | 'powder', name: string) => api<PlaceDetail>('GET', `places/${kind}/${encodeURIComponent(name.trim())}`);
export const fetchRankings = (kind: 'all' | 'cafe' | 'powder') => api<PlaceRanking[]>('GET', `rankings?kind=${kind}`);

/** Every tag in use, most used first. */
export const fetchTags = () => api<string[]>('GET', 'tags');

export const fetchProfileByHandle = (handle: string) => api<Profile | null>('GET', `users?handle=${encodeURIComponent(handle)}`);

export const fetchStats = (id: string) => api<ProfileStats>('GET', `users/${id}/stats`);

export const setLike = (reviewId: string, on: boolean) => api(on ? 'PUT' : 'DELETE', `reviews/${reviewId}/like`);

export const setFollow = (userId: string, on: boolean) => api(on ? 'PUT' : 'DELETE', `users/${userId}/follow`);

export const fetchComments = (reviewId: string) => api<Comment[]>('GET', `reviews/${reviewId}/comments`);

export const addComment = (reviewId: string, body: string) => api('POST', `reviews/${reviewId}/comments`, { body });

export const deleteComment = (id: string) => api('DELETE', `comments/${id}`);

/** Deletes the review and its photo. */
export const deleteReview = (id: string) => api('DELETE', `reviews/${id}`);

export const setTier = (id: string, tier: Review['tier']) => api('PATCH', `reviews/${id}`, { tier });

export const fetchTopList = (userId: string, n: 3 | 5) => api<(string | null)[]>('GET', `users/${userId}/top/${n}`);

export const saveTopList = (n: 3 | 5, ids: (string | null)[]) => api('PUT', `me/top/${n}`, { review_ids: ids });

export const updateProfile = (p: Pick<Profile, 'handle' | 'display_name' | 'bio'>) => api('PATCH', 'me', p);

export type NewReview = Omit<Review, 'id' | 'user_id' | 'created_at' | 'photo_id'>;

/** Saves the review with its photo, already resized by shrinkPhoto, and returns the new id. */
export async function createReview(r: NewReview, photo: Blob | null): Promise<string> {
  const form = new FormData();
  form.set('review', JSON.stringify(r));
  if (photo) form.set('photo', photo, 'photo.jpg');
  return (await api<{ id: string }>('POST', 'reviews', form)).id;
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
