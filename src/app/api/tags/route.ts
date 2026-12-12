import { route } from '@/server/http';
import { listTags } from '@/server/reviews';

export const dynamic = 'force-dynamic';

/** Every tag in use, most used first. */
export const GET = route(async () => listTags());
