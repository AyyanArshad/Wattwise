import 'dotenv/config';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { db, pool } from './client';

try {
  await migrate(db, { migrationsFolder: './src/server/db/migrations' });
  console.info('Database migrations completed.');
} catch (error) {
  console.error('Database migration failed.', error instanceof Error ? error.message : 'Unknown migration error.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
