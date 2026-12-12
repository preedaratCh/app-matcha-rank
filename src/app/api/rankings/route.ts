import { route } from '@/server/http';
import { listRankings } from '@/server/reviews';

export const GET = route(async (req) => listRankings(new URL(req.url).searchParams.get('kind')));
