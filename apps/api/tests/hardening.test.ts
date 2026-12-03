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

describe('input validation and project deletion hardening', () => {
  it('rejects unsafe profile image schemes and invalid clip fields, and deletes owned projects', async () => {
    const { prisma } = await import('@clipforge/database');
    const server = buildServer({ rateLimitMax: 10000 });
    const email = `hard-${Date.now()}@example.com`;
    const reg = await server.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email, password: 'password123', name: 'Hardener' },
    });
    expect(reg.statusCode).toBe(201);
    const token = reg.json().token as string;
    const userId = reg.json().user.id as string;

    const badImg = await server.inject({
      method: 'PATCH',
      url: '/api/auth/profile',
      headers: { authorization: `Bearer ${token}` },
      payload: { image: 'javascript:alert(1)' },
    });
    expect(badImg.statusCode).toBe(400);

    const project = await prisma.project.create({
      data: {
        userId,
        title: 'Delete Me',
        sourceType: 'URL',
        sourceUrl: 'https://www.youtube.com/watch?v=test',
        status: 'READY',
      },
    });
    const clip = await prisma.clip.create({
      data: {
        projectId: project.id,
        title: 'Clip 1',
        hook: 'Hook',
        startTime: 0,
        endTime: 30,
        viralScore: 80,
        reason: 'r',
        caption: 'c',
        hashtags: 'a',
      },
    });

    const badOffset = await server.inject({
      method: 'PUT',
      url: `/api/clips/${clip.id}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { subtitleOffset: 'not-a-number' },
    });
    expect(badOffset.statusCode).toBe(400);

    const badLayout = await server.inject({
      method: 'PUT',
      url: `/api/clips/${clip.id}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { layoutMode: 'invalid_mode' },
    });
    expect(badLayout.statusCode).toBe(400);

    const delRes = await server.inject({
      method: 'DELETE',
      url: `/api/projects/${project.id}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(delRes.statusCode).toBe(200);
    expect(await prisma.project.findUnique({ where: { id: project.id } })).toBeNull();

    await prisma.subscription.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await server.close();
  });
});
