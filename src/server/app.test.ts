import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const originalDatabaseUrl = process.env.DATABASE_URL;
process.env.DATABASE_URL = 'mysql://wattwise_test:wattwise_test@127.0.0.1:3306/wattwise_test';

const { app, pool } = await import('./app');

describe('API refresh behavior', () => {
  let server: ReturnType<typeof app.listen> | undefined;
  let baseUrl = '';

  beforeAll(async () => {
    const serverInstance = app.listen(0, '127.0.0.1');
    server = serverInstance;
    await new Promise<void>((resolve, reject) => {
      serverInstance.once('error', reject);
      serverInstance.once('listening', resolve);
    });

    const address = serverInstance.address();
    if (!address || typeof address === 'string') throw new Error('Expected the test server to listen on a TCP port.');
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server?.close((error) => (error ? reject(error) : resolve()));
      });
    }
    await pool.end();
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it('returns fresh health data and prevents caching private API responses', async () => {
    const healthResponse = await fetch(`${baseUrl}/api/health`);
    expect(healthResponse.status).toBe(200);
    expect(healthResponse.headers.get('cache-control')).toBe('no-store');
    expect(await healthResponse.json()).toEqual({ data: { status: 'ok' } });

    const privateResponse = await fetch(`${baseUrl}/api/dashboard/summary`);
    expect(privateResponse.status).toBe(401);
    expect(privateResponse.headers.get('cache-control')).toBe('no-store');
  });
});
