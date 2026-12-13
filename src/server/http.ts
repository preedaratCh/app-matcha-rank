import 'server-only';
import { localize } from './messages';

/** An error whose message is meant for the user. Anything else becomes a plain 500. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Wraps a route handler: blocks writes sent by other sites, and turns errors into JSON. */
export function route<C>(handler: (req: Request, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      const from = req.headers.get('sec-fetch-site');
      if (req.method !== 'GET' && from && from !== 'same-origin' && from !== 'none') throw new HttpError(403, 'คำขอนี้มาจากเว็บอื่น');
      const out = await handler(req, ctx);
      return out instanceof Response ? out : Response.json(out ?? null, { headers: { 'Cache-Control': 'private, no-store' } });
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: localize(req, e.message) }, { status: e.status });
      console.error(`${req.method} ${new URL(req.url).pathname}`, e);
      return Response.json({ error: localize(req, 'ระบบขัดข้อง ลองใหม่อีกครั้ง') }, { status: 500 });
    }
  };
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  const v: unknown = await req.json().catch(() => null);
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new HttpError(400, 'ข้อมูลไม่ถูกต้อง');
  return v as Record<string, unknown>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);

export function uuidOr404(v: unknown): string {
  if (!isUuid(v)) throw new HttpError(404, 'ไม่พบข้อมูล');
  return v.toLowerCase();
}

/** Trimmed text, counted in characters as MySQL counts them. */
export function text(v: unknown, label: string, max: number, min = 0): string {
  const s = typeof v === 'string' ? v.trim() : v == null ? '' : null;
  if (s === null || [...s].length > max || [...s].length < min) throw new HttpError(400, `${label}ต้องยาว ${min}–${max} ตัวอักษร`);
  return s;
}
