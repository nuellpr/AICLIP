import { afterEach, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index';

const originalClientId = process.env.GOOGLE_CLIENT_ID;

afterEach(() => {
  if (originalClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
  else process.env.GOOGLE_CLIENT_ID = originalClientId;
});

describe('Google OAuth state binding', () => {
  it('sets an HttpOnly state cookie and rejects a callback without it', async () => {
    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
    const server = buildServer({ rateLimitMax: 1000 });

    const start = await server.inject({ method: 'GET', url: '/api/auth/google/url' });
    expect(start.statusCode).toBe(200);
    expect(String(start.headers['set-cookie'])).toContain('oauth_state=');
    expect(String(start.headers['set-cookie'])).toContain('HttpOnly');

    const state = start.json().state as string;
    const callback = await server.inject({
      method: 'GET',
      url: `/api/auth/callback/google?code=fake&state=${state}`,
    });

    expect(callback.statusCode).toBe(302);
    expect(String(callback.headers.location)).toContain('/login?error=');
    await server.close();
  });
});

describe('payment simulation', () => {
  it('does not expose the simulate-success route', async () => {
    const server = buildServer({ rateLimitMax: 1000 });
    const res = await server.inject({
      method: 'POST',
      url: '/api/payment/simulate-success',
      payload: { orderId: 'TRX-test' },
    });
    expect(res.statusCode).toBe(404);
    await server.close();
  });
});
