import { route, uuidOr404 } from '@/server/http';
import { getStats } from '@/server/reviews';

export const GET = route(async (_req, { params }: RouteContext<'/api/users/[id]/stats'>) => getStats(uuidOr404((await params).id)));
