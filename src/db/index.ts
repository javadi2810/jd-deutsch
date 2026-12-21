import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { isSupabaseRestConfigured } from '../lib/supabase-rest.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function shouldUseSsl(connectionString?: string, host?: string): boolean {
  if (connectionString) {
    try {
      const parsed = new URL(connectionString);
      const sslMode = parsed.searchParams.get('sslmode');
      if (sslMode === 'disable') return false;
      return parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1';
    } catch {
      return !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1');
    }
  }
  return Boolean(
    host && !host.startsWith('/') && host !== 'localhost' && host !== '127.0.0.1'
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString = process.env['DATABASE_URL']?.trim();
    const host = process.env['SQL_HOST']?.trim();
    const port = process.env['SQL_PORT'] ? Number(process.env['SQL_PORT']) : undefined;
    const isRemoteTcp = shouldUseSsl(connectionString, host);

    global._postgresPool = connectionString
      ? new Pool({
          connectionString,
          ssl: isRemoteTcp ? { rejectUnauthorized: false } : undefined,
          max: 10,
          connectionTimeoutMillis: 15000,
        })
      : new Pool({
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
  return Boolean(
    isSupabaseRestConfigured() ||
      process.env['DATABASE_URL']?.trim() ||
      (process.env['SQL_HOST']?.trim() && process.env['SQL_DB_NAME']?.trim())
  );
}
