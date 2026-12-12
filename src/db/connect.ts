// Opens the database and applies migrations. Shared by the app and scripts/seed.mjs.
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import mysql, { type RowDataPacket } from 'mysql2/promise';
import * as schema from './schema.ts';

const env = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
};

export async function connect() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    database: env('DB_NAME'),
    user: env('DB_USER'),
    password: env('DB_PASSWORD'),
    charset: 'utf8mb4_unicode_ci',
    timezone: 'Z',
    // Shared hosting allows few connections per database user.
    connectionLimit: 5,
    maxIdle: 2,
    idleTimeout: 30_000,
  });
  try {
    const c = await pool.getConnection();
    try {
      // One process migrates at a time. The lock is server-wide, so it carries the database name.
      const [[lock]] = await c.query<RowDataPacket[]>("select get_lock(left(concat(database(), '.migrate'), 64), 60) as ok");
      if (lock.ok !== 1) throw new Error('Another process is still migrating the database');
      const [[db]] = await c.query<RowDataPacket[]>('select @@character_set_database as charset');
      // New tables take this charset, and Thai text needs it.
      if (db.charset !== 'utf8mb4') await c.query('alter database character set utf8mb4 collate utf8mb4_unicode_ci');
      await migrate(drizzle(c), { migrationsFolder: join(process.cwd(), 'drizzle') });
    } finally {
      // Closing the connection also releases the lock.
      c.destroy();
    }
  } catch (e) {
    await pool.end();
    throw e;
  }
  return { pool, db: drizzle(pool, { schema, mode: 'default' }) };
}
