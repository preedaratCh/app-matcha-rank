import 'server-only';
import { connect } from './connect.ts';

// Kept on globalThis so hot reload in development reuses the pool.
const g = globalThis as { __db?: ReturnType<typeof connect> };

/** The database, connected and migrated on first use. A failed attempt is retried by the next caller. */
export async function getDb() {
  g.__db ??= connect().catch((e) => {
    g.__db = undefined;
    throw e;
  });
  return (await g.__db).db;
}
