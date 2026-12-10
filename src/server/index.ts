import 'dotenv/config';
import { app, pool } from './app';

const port = Number(process.env.API_PORT ?? process.env.PORT ?? 3000);
const host = process.env.API_HOST ?? '0.0.0.0';
const server = app.listen(port, host, () => {
  console.info(`Watt-Wise API listening on ${host}:${port}`);
});

async function shutDown(signal: string): Promise<void> {
  console.info(`${signal} received; closing Watt-Wise server.`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutDown('SIGTERM'));
process.on('SIGINT', () => void shutDown('SIGINT'));
