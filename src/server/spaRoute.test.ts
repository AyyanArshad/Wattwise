import { describe, expect, it } from 'vitest';
import express from 'express';
import { SPA_FALLBACK_ROUTE } from './spaRoute';

const app = express();
app.get(SPA_FALLBACK_ROUTE, (_request, response) => response.status(200).send('client index'));

describe('production SPA fallback route', () => {
  it('matches the home page and nested client-side routes under Express 5', async () => {
    const server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.once('listening', resolve);
    });

    try {
      const address = server.address();
      if (!address || typeof address === 'string') throw new Error('Expected a TCP listener address.');
      const baseUrl = `http://127.0.0.1:${address.port}`;

      for (const path of ['/', '/reports']) {
        const response = await fetch(new URL(path, baseUrl));
        expect(response.status).toBe(200);
        expect(await response.text()).toBe('client index');
      }
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });
});
