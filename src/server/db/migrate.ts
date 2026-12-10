import 'dotenv/config';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { db, pool } from './client';
import { safeErrorSummary } from '../security/safeErrorSummary';

try {
  await migrate(db, { migrationsFolder: './src/server/db/migrations' });
  console.info('Database migrations completed.');
} catch (error) {
  console.error('Database migration failed.', JSON.stringify(safeErrorSummary(error)));
  process.exitCode = 1;
} finally {
  await pool.end();
}
