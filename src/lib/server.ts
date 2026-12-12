import 'server-only';
import { cache } from 'react';
import { isUuid } from '@/server/http';
import { getReview } from '@/server/reviews';

/** Public review read for metadata and OG images: shared links must preview without a session. */
export const getPublicReview = cache(async (id: string) => (isUuid(id) ? getReview(id) : null));
