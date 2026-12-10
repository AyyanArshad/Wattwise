import { createPool } from 'mysql2/promise';
import { drizzle } from 'drizzle-orm/mysql2';
import * as schema from './schema';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is not configured. Add the managed database capability or provide a MySQL connection URL.');
}

const parsedUrl = new URL(databaseUrl);
const databaseName = decodeURIComponent(parsedUrl.pathname.replace(/^\//, ''));

if (!databaseName) {
  throw new Error('DATABASE_URL must include a database name.');
}

export const pool = createPool({
  host: parsedUrl.hostname,
  port: Number(parsedUrl.port || 3306),
  user: decodeURIComponent(parsedUrl.username),
  password: decodeURIComponent(parsedUrl.password),
  database: databaseName,
  waitForConnections: true,
  connectionLimit: 10,
  maxIdle: 2,
  idleTimeout: 240_000,
  queueLimit: 0,
  enableKeepAlive: true,
  ssl: process.env.DB_SSL === 'false' ? undefined : { rejectUnauthorized: process.env.DB_SSL_STRICT !== 'false' },
});

export const db = drizzle({ client: pool, schema, mode: 'default' });
export type Database = typeof db;
