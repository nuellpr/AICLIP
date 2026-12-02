import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index';
import { prisma } from '@clipforge/database';

vi.mock('../src/services/emailService', () => ({
  sendWelcomeEmail: async () => true,
  sendVerificationEmail: async () => true,
  sendPasswordResetEmail: async () => true,
}));

beforeAll(() => {
  // Anggap SMTP aktif agar registrasi memakai jalur verifikasi email.
  process.env.SMTP_USER = 'test@example.com';
  process.env.SMTP_PASS = 'test-pass';
});

const createdEmails: string[] = [];

function uniqueEmail(prefix = 'account') {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}@example.com`;
}

afterEach(async () => {
  for (const email of createdEmails.splice(0)) {
    await prisma.user.deleteMany({ where: { email } });
  }
});

async function register(server: ReturnType<typeof buildServer>, email: string) {
  const res = await server.inject({
    method: 'POST',
    url: '/api/auth/register',
    payload: { email, password: 'password123', name: 'Account Test' },
  });
  createdEmails.push(email);
  expect(res.statusCode).toBe(201);
  return res;
}

describe('email verification and password reset', () => {
  it('grants the 2 trial credits only after email verification, once', async () => {
    const server = buildServer({ rateLimitMax: 1000 });
    const email = uniqueEmail('verify');
    await register(server, email);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const before = await prisma.subscription.findUniqueOrThrow({ where: { userId: user.id } });
    expect(before.credits).toBe(0);
    expect(user.emailVerifiedAt).toBeNull();

    const token = server.jwt.sign(
      { sub: user.id, purpose: 'verify-email' },
      { expiresIn: '1h' }
    );
    const first = await server.inject({
      method: 'GET',
      url: `/api/auth/verify-email?token=${encodeURIComponent(token)}`,
    });
    expect(first.statusCode).toBe(302);
    expect(first.headers.location).toContain('/login?verified=1');

    const after = await prisma.user.findUniqueOrThrow({ where: { email } });
    const sub = await prisma.subscription.findUniqueOrThrow({ where: { userId: user.id } });
    expect(after.emailVerifiedAt).toBeTruthy();
    expect(sub.credits).toBe(2);

    // Verifying again must not add more credits.
    await server.inject({
      method: 'GET',
      url: `/api/auth/verify-email?token=${encodeURIComponent(token)}`,
    });
    const subAgain = await prisma.subscription.findUniqueOrThrow({ where: { userId: user.id } });
    expect(subAgain.credits).toBe(2);
    await server.close();
  });

  it('resets the password with a valid token', async () => {
    const server = buildServer({ rateLimitMax: 1000 });
    const email = uniqueEmail('reset');
    await register(server, email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });

    const token = server.jwt.sign(
      { sub: user.id, purpose: 'reset-password' },
      { expiresIn: '30m' }
    );
    const reset = await server.inject({
      method: 'POST',
      url: '/api/auth/reset-password',
      payload: { token, password: 'newpassword123' },
    });
    expect(reset.statusCode).toBe(200);

    const login = await server.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email, password: 'newpassword123' },
    });
    expect(login.statusCode).toBe(200);

    const oldLogin = await server.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email, password: 'password123' },
    });
    expect(oldLogin.statusCode).toBe(401);
    await server.close();
  });

  it('always answers forgot-password without revealing registered emails', async () => {
    const server = buildServer({ rateLimitMax: 1000 });
    const res = await server.inject({
      method: 'POST',
      url: '/api/auth/forgot-password',
      payload: { email: uniqueEmail('unknown') },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });
    await server.close();
  });
});
