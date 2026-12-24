// Runs against a real, already migrated database:
// TEST_DATABASE_URL=mysql://user:pass@127.0.0.1:3306/dbname pnpm test
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('API with a real database', () => {
  const username = `t${Date.now()}`;
  const cookies: Record<string, string> = {};
  let baseUrl = '';
  let close: () => Promise<void>;

  async function send(method: string, path: string, body?: unknown) {
    const response = await fetch(baseUrl + path, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-csrf-token': cookies.ww_csrf ?? '',
        cookie: Object.entries(cookies).map(([name, value]) => `${name}=${value}`).join('; '),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const header of response.headers.getSetCookie()) {
      const [name, value] = header.split(';')[0].split('=');
      cookies[name] = value;
    }
    return response.status;
  }

  const account = () => ({ fullName: 'Test User', username, phoneNumber: '03001234567', password: 'longpassword123' });
  const fan = { name: 'Fan', powerWatts: 75, hoursPerDay: 8, daysInPeriod: 30 };

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl;
    process.env.DB_SSL = 'false';
    process.env.COOKIE_SECURE = 'false';
    const { app, pool } = await import('./app');
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const address = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${address.port}`;
    close = async () => {
      await new Promise((resolve) => server.close(resolve));
      await pool.end();
    };
    await send('GET', '/api/auth/csrf');
    expect(await send('POST', '/api/auth/register', account())).toBe(201);
  });

  afterAll(async () => close?.());

  it('returns 409 for a username that is already taken', async () => {
    const savedCookies = { ...cookies };
    expect(await send('POST', '/api/auth/register', account())).toBe(409);
    Object.assign(cookies, savedCookies);
  });

  it('returns 409, never 500, when the same appliance is added at the same time', async () => {
    const statuses = await Promise.all(Array.from({ length: 8 }, () => send('POST', '/api/appliances', { ...fan, name: 'Race' })));
    expect(statuses.sort()).toEqual([201, 409, 409, 409, 409, 409, 409, 409]);
  });

  it.each([
    ['blank hours', { hoursPerDay: '' }],
    ['null hours', { hoursPerDay: null }],
    ['true as watts', { powerWatts: true }],
    ['watts too small to store', { powerWatts: 0.0001 }],
    ['huge watts', { powerWatts: 1e10 }],
    ['huge days', { daysInPeriod: 1e8 }],
  ])('rejects %s with 400', async (label, change) => {
    expect(await send('POST', '/api/appliances', { ...fan, name: label, ...change })).toBe(400);
  });

  it('rejects a huge rate with 400', async () => {
    expect(await send('PUT', '/api/settings', { ratePerKwh: 1e9, currencyLabel: 'PKR' })).toBe(400);
  });

  it.each(['', null, 1e9])('rejects threshold %j with 400', async (dailyThresholdKwh) => {
    expect(await send('PUT', '/api/threshold', { dailyThresholdKwh })).toBe(400);
  });
});
