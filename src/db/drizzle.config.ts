import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const databaseUrl = process.env['DATABASE_URL']?.trim();
const sqlHost = process.env['SQL_HOST']?.trim();
const sqlDbName = process.env['SQL_DB_NAME']?.trim();
const user = process.env['SQL_ADMIN_USER'] || process.env['SQL_USER'];
const password = process.env['SQL_ADMIN_PASSWORD'] || process.env['SQL_PASSWORD'];
const port = process.env['SQL_PORT'] ? Number(process.env['SQL_PORT']) : 5432;

if (!databaseUrl) {
  if (!sqlHost) throw new Error('DATABASE_URL or SQL_HOST must be set in environment variables.');
  if (!sqlDbName) throw new Error('DATABASE_URL or SQL_DB_NAME must be set in environment variables.');
  if (!user) throw new Error('DATABASE_URL or SQL_ADMIN_USER must be set in environment variables.');
  if (!password) throw new Error('DATABASE_URL or SQL_ADMIN_PASSWORD must be set in environment variables.');
}

const isRemote = databaseUrl
  ? !databaseUrl.includes('localhost') && !databaseUrl.includes('127.0.0.1')
  : Boolean(sqlHost && sqlHost !== 'localhost' && sqlHost !== '127.0.0.1');

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: databaseUrl
    ? {
        url: databaseUrl,
        ssl: isRemote ? { rejectUnauthorized: false } : false,
      }
    : {
        host: sqlHost!,
        port,
        user: user!,
        password: password!,
        database: sqlDbName!,
        ssl: isRemote ? { rejectUnauthorized: false } : false,
      },
  verbose: false,
});
