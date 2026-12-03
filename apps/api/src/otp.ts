import crypto from 'crypto';
import { prisma } from '@clipforge/database';

export const OTP_MAX_ATTEMPTS = 5;
export const OTP_LOCK_MS = 24 * 60 * 60 * 1000; // cooldown 24 jam setelah 5x gagal
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_MS = 60 * 1000;

export type OtpPurpose = 'LOGIN' | 'REGISTER';

type OtpFail = { ok: false; status: number; error: string; retryAfterSec?: number; locked?: boolean; attemptsLeft?: number };

// OTP aktif secara default; set OTP_ENABLED=false untuk mematikan (mis. di test).
export function otpEnabled(): boolean {
  return process.env.OTP_ENABLED !== 'false';
}

export function hashOtp(email: string, purpose: OtpPurpose, code: string): string {
  const secret = process.env.AUTH_SECRET || 'dev-insecure-secret-change-in-production';
  return crypto.createHmac('sha256', secret).update(`${purpose}:${email}:${code}`).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function lockedResult(until: Date): OtpFail {
  const sec = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.ceil((sec % 3600) / 60);
  return {
    ok: false,
    status: 429,
    locked: true,
    retryAfterSec: sec,
    error: `Terlalu banyak percobaan OTP. Coba lagi dalam ${h > 0 ? `${h} jam ` : ''}${m} menit.`,
  };
}

/**
 * Buat/kirim ulang kode OTP.
 * - mode 'start' (setelah password benar / form daftar): jika kode masih dalam masa tunggu kirim ulang, kode lama dipakai (code = null).
 * - mode 'resend': wajib sudah ada challenge dan menghormati jeda 60 detik.
 */
export async function issueOtp(
  email: string,
  purpose: OtpPurpose,
  opts: { payload?: unknown; mode: 'start' | 'resend' }
): Promise<{ ok: true; code: string | null } | OtpFail> {
  const now = new Date();
  const existing = await prisma.otpChallenge.findUnique({ where: { email_purpose: { email, purpose } } });

  if (existing?.lockedUntil && existing.lockedUntil > now) return lockedResult(existing.lockedUntil);

  if (opts.mode === 'resend' && !existing) {
    return { ok: false, status: 400, error: 'Sesi OTP tidak ditemukan. Silakan ulangi proses masuk/daftar.' };
  }

  const payloadJson = opts.payload === undefined ? undefined : JSON.stringify(opts.payload);

  if (existing) {
    const sinceSend = now.getTime() - existing.lastSentAt.getTime();
    if (sinceSend < OTP_RESEND_MS && existing.expiresAt > now) {
      if (opts.mode === 'resend') {
        return {
          ok: false,
          status: 429,
          error: `Tunggu ${Math.ceil((OTP_RESEND_MS - sinceSend) / 1000)} detik sebelum meminta kode baru.`,
        };
      }
      if (payloadJson !== undefined) {
        await prisma.otpChallenge.update({ where: { id: existing.id }, data: { payload: payloadJson } });
      }
      return { ok: true, code: null };
    }
  }

  // Kunci 24 jam sudah lewat -> mulai dari 0; selain itu attempts dipertahankan.
  const lockExpired = !!existing?.lockedUntil && existing.lockedUntil <= now;
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  const data = {
    codeHash: hashOtp(email, purpose, code),
    expiresAt: new Date(now.getTime() + OTP_TTL_MS),
    lastSentAt: now,
  };

  if (existing) {
    await prisma.otpChallenge.update({
      where: { id: existing.id },
      data: {
        ...data,
        ...(payloadJson !== undefined ? { payload: payloadJson } : {}),
        ...(lockExpired ? { attempts: 0, lockedUntil: null } : {}),
      },
    });
  } else {
    await prisma.otpChallenge.create({
      data: { email, purpose, ...data, payload: payloadJson ?? null },
    });
  }
  return { ok: true, code };
}

// Jika email gagal terkirim, jangan paksa user menunggu 60 detik.
export async function resetOtpSendCooldown(email: string, purpose: OtpPurpose) {
  await prisma.otpChallenge
    .updateMany({ where: { email, purpose }, data: { lastSentAt: new Date(0) } })
    .catch(() => {});
}

/**
 * Verifikasi kode. Percobaan dihitung (atomic increment) SEBELUM kode dibandingkan, sehingga
 * request paralel tidak bisa menebak lebih dari OTP_MAX_ATTEMPTS kali.
 */
export async function verifyOtp(
  email: string,
  purpose: OtpPurpose,
  code: string
): Promise<{ ok: true; payload: any | null } | OtpFail> {
  const now = new Date();
  const row = await prisma.otpChallenge.findUnique({ where: { email_purpose: { email, purpose } } });
  if (!row) {
    return { ok: false, status: 400, error: 'Kode OTP tidak ditemukan. Silakan ulangi proses masuk/daftar.' };
  }
  if (row.lockedUntil) {
    if (row.lockedUntil > now) return lockedResult(row.lockedUntil);
    return { ok: false, status: 400, error: 'Kode OTP sudah tidak berlaku. Silakan minta kode baru.' };
  }
  if (row.expiresAt <= now) {
    return { ok: false, status: 400, error: 'Kode OTP kedaluwarsa. Silakan minta kode baru.' };
  }

  const updated = await prisma.otpChallenge.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
  const lockUntil = new Date(now.getTime() + OTP_LOCK_MS);

  if (updated.attempts > OTP_MAX_ATTEMPTS) {
    await prisma.otpChallenge.updateMany({ where: { id: row.id, lockedUntil: null }, data: { lockedUntil: lockUntil } });
    return lockedResult(lockUntil);
  }

  if (safeEqualHex(hashOtp(email, purpose, code), row.codeHash)) {
    await prisma.otpChallenge.deleteMany({ where: { id: row.id } });
    let payload: any = null;
    try {
      payload = row.payload ? JSON.parse(row.payload) : null;
    } catch {}
    return { ok: true, payload };
  }

  const left = OTP_MAX_ATTEMPTS - updated.attempts;
  if (left <= 0) {
    await prisma.otpChallenge.updateMany({ where: { id: row.id, lockedUntil: null }, data: { lockedUntil: lockUntil } });
    return lockedResult(lockUntil);
  }
  return { ok: false, status: 400, attemptsLeft: left, error: `Kode OTP salah. Sisa percobaan: ${left}.` };
}
