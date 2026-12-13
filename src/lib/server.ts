import 'server-only';
import { cache } from 'react';
import { isUuid } from '@/server/http';
import { getPlace, getReview } from '@/server/reviews';

/** Public review read for metadata and OG images: shared links must preview without a session. */
export const getPublicReview = cache(async (id: string) => (isUuid(id) ? getReview(id) : null));

/** Public place read, shared by the page and its metadata within one request. */
export const getPublicPlace = cache(getPlace);
