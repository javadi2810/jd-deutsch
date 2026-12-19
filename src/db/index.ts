import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const host = process.env['SQL_HOST'];
    const port = process.env['SQL_PORT'] ? Number(process.env['SQL_PORT']) : undefined;
    const isRemoteTcp = Boolean(
      host && !host.startsWith('/') && host !== 'localhost' && host !== '127.0.0.1'
    );

    global._postgresPool = new Pool({
      host,
      port,
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      ssl: isRemoteTcp ? { rejectUnauthorized: false } : undefined,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env['SQL_HOST'] && process.env['SQL_DB_NAME']);
}

