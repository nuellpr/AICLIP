import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { prisma } from '@clipforge/database';

const sent = vi.hoisted(() => [] as { email: string; code: string; purpose: string }[]);

vi.mock('../src/services/emailService', () => ({
  sendWelcomeEmail: async () => true,
  sendVerificationEmail: async () => true,
  sendPasswordResetEmail: async () => true,
  sendOtpEmail: async (o: { toEmail: string; code: string; purpose: string }) => {
    sent.push({ email: o.toEmail, code: o.code, purpose: o.purpose });
    return true;
  },
}));

import { buildServer } from '../src/index';

let server: ReturnType<typeof buildServer>;
const createdEmails: string[] = [];

function uniqueEmail(prefix = 'otp') {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 100000)}@example.com`;
}

function lastCode(email: string) {
  const hit = [...sent].reverse().find((s) => s.email === email);
  expect(hit).toBeTruthy();
  return hit!.code;
}

const wrongCode = (real: string) => (real === '000000' ? '111111' : '000000');

async function verify(email: string, purpose: 'LOGIN' | 'REGISTER', code: string) {
  return server.inject({ method: 'POST', url: '/api/auth/otp/verify', payload: { email, purpose, code } });
}

beforeAll(() => {
  process.env.OTP_ENABLED = 'true';
  server = buildServer({ rateLimitMax: 100000 });
});

afterAll(async () => {
  process.env.OTP_ENABLED = 'false';
  await server.close();
});

afterEach(async () => {
  for (const email of createdEmails.splice(0)) {
    await prisma.otpChallenge.deleteMany({ where: { email } });
    await prisma.user.deleteMany({ where: { email } });
  }
});

describe('OTP register', () => {
  it('creates the account only after the OTP is verified, then grants trial credits', async () => {
    const email = uniqueEmail('reg');
    createdEmails.push(email);

    const reg = await server.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email, password: 'password123', name: 'Otp Reg' },
    });
    expect(reg.statusCode).toBe(200);
    expect(reg.json()).toMatchObject({ otpRequired: true, purpose: 'REGISTER', email });
    expect(reg.json().token).toBeUndefined();
    expect(await prisma.user.findUnique({ where: { email } })).toBeNull();

    const code = lastCode(email);
    const bad = await verify(email, 'REGISTER', wrongCode(code));
    expect(bad.statusCode).toBe(400);
    expect(bad.json().attemptsLeft).toBe(4);

    const ok = await verify(email, 'REGISTER', code);
    expect(ok.statusCode).toBe(200);
    expect(ok.json().token).toBeTruthy();
    expect(String(ok.headers['set-cookie'])).toContain('clipforge_token=');

    const user = await prisma.user.findUnique({ where: { email } });
    expect(user?.emailVerifiedAt).toBeTruthy();
    const sub = await prisma.subscription.findUnique({ where: { userId: user!.id } });
    expect(sub?.credits).toBe(2);

    // kode sekali pakai
    const replay = await verify(email, 'REGISTER', code);
    expect(replay.statusCode).toBe(400);
  });
});

describe('OTP login', () => {
  async function makeUser(email: string) {
    createdEmails.push(email);
    process.env.OTP_ENABLED = 'false';
    const res = await server.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email, password: 'password123' },
    });
    process.env.OTP_ENABLED = 'true';
    expect(res.statusCode).toBe(201);
  }

  it('does not issue a session on password alone and accepts the right code', async () => {
    const email = uniqueEmail('login');
    await makeUser(email);

    const login = await server.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password123' } });
    expect(login.statusCode).toBe(200);
    expect(login.json().otpRequired).toBe(true);
    expect(login.json().token).toBeUndefined();
    expect(login.headers['set-cookie']).toBeUndefined();

    const ok = await verify(email, 'LOGIN', lastCode(email));
    expect(ok.statusCode).toBe(200);
    expect(ok.json().token).toBeTruthy();
  });

  it('locks for 24h after 5 wrong codes, even with the correct code or a resend', async () => {
    const email = uniqueEmail('lock');
    await makeUser(email);
    await server.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password123' } });
    const code = lastCode(email);

    for (let i = 1; i <= 4; i++) {
      const r = await verify(email, 'LOGIN', wrongCode(code));
      expect(r.statusCode).toBe(400);
      expect(r.json().attemptsLeft).toBe(5 - i);
    }
    const fifth = await verify(email, 'LOGIN', wrongCode(code));
    expect(fifth.statusCode).toBe(429);
    expect(fifth.json().locked).toBe(true);
    expect(fifth.json().retryAfterSec).toBeGreaterThan(23 * 3600);

    const row = await prisma.otpChallenge.findUnique({ where: { email_purpose: { email, purpose: 'LOGIN' } } });
    const lockMs = row!.lockedUntil!.getTime() - Date.now();
    expect(lockMs).toBeGreaterThan(23.9 * 3600 * 1000);
    expect(lockMs).toBeLessThanOrEqual(24 * 3600 * 1000);

    // kode benar pun ditolak selama kunci aktif
    expect((await verify(email, 'LOGIN', code)).statusCode).toBe(429);
    // kirim ulang & login ulang tidak membuka kunci
    expect((await server.inject({ method: 'POST', url: '/api/auth/otp/resend', payload: { email, purpose: 'LOGIN' } })).statusCode).toBe(429);
    expect((await server.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password123' } })).statusCode).toBe(429);
  });

  it('does not reset the attempt counter when a new code is requested', async () => {
    const email = uniqueEmail('resend');
    await makeUser(email);
    await server.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password123' } });
    const code = lastCode(email);
    await verify(email, 'LOGIN', wrongCode(code));
    await verify(email, 'LOGIN', wrongCode(code));

    // lewati jeda 60 detik
    await prisma.otpChallenge.updateMany({ where: { email }, data: { lastSentAt: new Date(Date.now() - 61_000) } });
    const resend = await server.inject({ method: 'POST', url: '/api/auth/otp/resend', payload: { email, purpose: 'LOGIN' } });
    expect(resend.statusCode).toBe(200);

    const fresh = lastCode(email);
    const r = await verify(email, 'LOGIN', wrongCode(fresh));
    expect(r.json().attemptsLeft).toBe(2); // 5 - (2 sebelumnya + 1 ini)
  });

  it('rejects resend inside the 60s window and malformed codes', async () => {
    const email = uniqueEmail('cool');
    await makeUser(email);
    await server.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password123' } });

    const early = await server.inject({ method: 'POST', url: '/api/auth/otp/resend', payload: { email, purpose: 'LOGIN' } });
    expect(early.statusCode).toBe(429);

    const malformed = await verify(email, 'LOGIN', 'abc');
    expect(malformed.statusCode).toBe(400);
    const row = await prisma.otpChallenge.findUnique({ where: { email_purpose: { email, purpose: 'LOGIN' } } });
    expect(row?.attempts).toBe(0); // input tidak valid tidak menghabiskan percobaan
  });

  it('wrong password never triggers an OTP email', async () => {
    const email = uniqueEmail('badpw');
    await makeUser(email);
    const before = sent.length;
    const res = await server.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'salah-banget' } });
    expect(res.statusCode).toBe(401);
    expect(sent.length).toBe(before);
  });

  it('requires OTP on Google login and enforces 24h lock', async () => {
    const email = uniqueEmail('glogin');
    createdEmails.push(email);
    const prevAllow = process.env.ALLOW_INSECURE_GOOGLE_AUTH;
    process.env.ALLOW_INSECURE_GOOGLE_AUTH = 'true';
    try {
      const gRes = await server.inject({
        method: 'POST',
        url: '/api/auth/google',
        payload: { email, name: 'Google OTP User' },
      });
      expect(gRes.statusCode).toBe(200);
      expect(gRes.json().otpRequired).toBe(true);
      expect(gRes.json().token).toBeUndefined();
      expect(gRes.headers['set-cookie']).toBeUndefined();

      const code = lastCode(email);
      for (let i = 0; i < 5; i++) {
        await verify(email, 'LOGIN', wrongCode(code));
      }

      const lockedG = await server.inject({
        method: 'POST',
        url: '/api/auth/google',
        payload: { email, name: 'Google OTP User' },
      });
      expect(lockedG.statusCode).toBe(429);
      expect(lockedG.json().locked).toBe(true);
    } finally {
      if (prevAllow === undefined) delete process.env.ALLOW_INSECURE_GOOGLE_AUTH;
      else process.env.ALLOW_INSECURE_GOOGLE_AUTH = prevAllow;
    }
  });
});
