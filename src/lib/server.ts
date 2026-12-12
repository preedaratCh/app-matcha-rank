import 'server-only';
import { cache } from 'react';
import { publicServerClient } from './supabase';
import type { FeedReview } from './types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Public review read for metadata and OG images: shared links must preview without a session. */
export const getPublicReview = cache(async (id: string): Promise<FeedReview | null> => {
  if (!UUID.test(id)) return null;
  const { data } = await publicServerClient().from('review_feed').select('*').eq('id', id).maybeSingle();
  return data as FeedReview | null;
});
