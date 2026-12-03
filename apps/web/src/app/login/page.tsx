'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Captions,
  Loader2,
  Lock,
  Mail,
  Scissors,
  User,
  Zap,
} from 'lucide-react';
import { setAuthSession } from '@/lib/auth';
import { getApiUrl } from '@/lib/api';

const displayFont = { fontFamily: 'var(--font-space-grotesk), system-ui, sans-serif' } as React.CSSProperties;

const features = [
  { icon: Scissors, text: 'AI potong momen terbaik otomatis' },
  { icon: Captions, text: 'Subtitle karaoke auto-sync' },
  { icon: Zap, text: 'Render 9:16 siap posting' },
];

const subtitleChips = [
  { label: 'HOOK', className: 'border-[#EA4C89]/35 bg-[#EA4C89]/10 text-[#FF8FBE]' },
  { label: 'POV', className: 'border-[#7C3AED]/40 bg-[#7C3AED]/15 text-[#C4B5FD]' },
  { label: 'WAJIB TONTON', className: 'border-[#6EE7B7]/30 bg-[#6EE7B7]/10 text-[#6EE7B7]' },
];

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [emailMode, setEmailMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  // Langkah OTP (setelah password benar / form daftar)
  const [otpStep, setOtpStep] = useState<{ email: string; purpose: 'LOGIN' | 'REGISTER' } | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpLocked, setOtpLocked] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

  // If already authenticated, skip login
  useEffect(() => {
    const user = localStorage.getItem('clipforge_user');
    if (user) {
      router.replace('/dashboard');
    }
  }, [router]);

  // Show error from OAuth callback redirect (?error=...)
  useEffect(() => {
    const err = searchParams.get('error');
    if (err) {
      setError(decodeURIComponent(err));
    }
    if (searchParams.get('verified')) {
      setNotice('Email berhasil diverifikasi. 2 kredit gratis sudah aktif.');
    }
    if (searchParams.get('otp') === '1') {
      const otpEmail = searchParams.get('email');
      const otpPurpose = searchParams.get('purpose') === 'REGISTER' ? 'REGISTER' : 'LOGIN';
      if (otpEmail) {
        setOtpStep({ email: otpEmail, purpose: otpPurpose });
        setOtpCode('');
        setOtpLocked(false);
        setResendIn(60);
        setNotice(`Kode OTP 6 digit sudah dikirim ke ${otpEmail}. Berlaku 10 menit.`);
      }
    }
  }, [searchParams]);

  const executeGoogleAuthWithToken = async (idToken: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(getApiUrl('/api/auth/google'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ idToken }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal masuk dengan Akun Google');
      }

      if (data.otpRequired) {
        setOtpStep({ email: data.email, purpose: data.purpose });
        setOtpCode('');
        setOtpLocked(false);
        setResendIn(Number(data.resendAfterSec) || 60);
        setNotice(`Kode OTP 6 digit sudah dikirim ke ${data.email}. Berlaku 10 menit.`);
        return;
      }

      setAuthSession(data.token, data.user);
      router.push('/dashboard');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Optional: GIS One Tap - only initialize if client ID present
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    if (typeof window === 'undefined') return;
    if (document.querySelector('script[src="https://accounts.google.com/gsi/client"]')) return;

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      try {
        const w = window as unknown as { google?: { accounts?: { id?: { initialize: (opts: unknown) => void; prompt: () => void } } } };
        if (w.google?.accounts?.id) {
          w.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: (response: unknown) => {
              const cred = (response as { credential?: string })?.credential;
              if (cred) {
                executeGoogleAuthWithToken(cred);
              }
            },
            auto_select: false,
            cancel_on_tap_outside: false,
          } as unknown);
          // w.google.accounts.id.prompt();
        }
      } catch (_e) {
        /* ignore */
      }
    };
    script.onerror = () => {
      console.warn('Failed to load Google GSI script');
    };
    document.body.appendChild(script);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [GOOGLE_CLIENT_ID]);

  const handleGoogleButtonClick = () => {
    setLoading(true);
    setError(null);
    // Navigasi top-level lewat rewrite web agar cookie state OAuth tersimpan
    // di origin yang sama dengan redirect_uri callback.
    window.location.href = '/api/auth/google/url?redirect=1';
  };

  const handleEmailAuth = async () => {
    if (!email || !password) {
      setError('Email dan password wajib diisi');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(getApiUrl(emailMode === 'login' ? '/api/auth/login' : '/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password, ...(emailMode === 'register' && name ? { name } : {}) }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal masuk');
      }

      if (data.otpRequired) {
        setOtpStep({ email: data.email, purpose: data.purpose });
        setOtpCode('');
        setOtpLocked(false);
        setResendIn(Number(data.resendAfterSec) || 60);
        setNotice(`Kode OTP 6 digit sudah dikirim ke ${data.email}. Berlaku 10 menit.`);
        return;
      }

      setAuthSession(data.token, data.user);
      router.push('/dashboard');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpStep) return;
    if (!/^\d{6}$/.test(otpCode)) {
      setError('Masukkan 6 digit kode OTP');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(getApiUrl('/api/auth/otp/verify'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: otpStep.email, purpose: otpStep.purpose, code: otpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.locked) setOtpLocked(true);
        setOtpCode('');
        throw new Error(data.error || 'Verifikasi OTP gagal');
      }
      setAuthSession(data.token, data.user);
      router.push('/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Verifikasi OTP gagal');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpStep || resendIn > 0) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(getApiUrl('/api/auth/otp/resend'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: otpStep.email, purpose: otpStep.purpose }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.locked) setOtpLocked(true);
        throw new Error(data.error || 'Gagal mengirim ulang kode');
      }
      setOtpCode('');
      setResendIn(Number(data.resendAfterSec) || 60);
      setNotice('Kode OTP baru sudah dikirim. Cek inbox dan spam.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim ulang kode');
    } finally {
      setLoading(false);
    }
  };

  const backFromOtp = () => {
    setOtpStep(null);
    setOtpCode('');
    setOtpLocked(false);
    setResendIn(0);
    setError(null);
    setNotice(null);
  };

  return (
    <div className="cf-auth min-h-screen bg-[#07060B] text-[#F5F3EF] selection:bg-[#EA4C89] selection:text-white">
      <div className="mx-auto grid min-h-screen w-full max-w-[1560px] lg:grid-cols-[11fr_9fr]">
        {/* KIRI: brand panel / header ringkas di mobile */}
        <section className="relative overflow-hidden border-b border-[#26242F] px-5 pb-8 pt-6 sm:px-8 lg:flex lg:flex-col lg:justify-center lg:border-b-0 lg:border-r lg:px-14 lg:py-16 xl:px-20">
          <div aria-hidden className="pointer-events-none absolute -left-24 -top-20 h-80 w-80 rounded-full bg-[#EA4C89]/15 blur-[110px]" />
          <div aria-hidden className="pointer-events-none absolute -bottom-28 right-0 h-96 w-96 rounded-full bg-[#7C3AED]/20 blur-[130px]" />
          <div aria-hidden className="pointer-events-none absolute right-1/3 top-1/2 h-48 w-48 rounded-full bg-[#6EE7B7]/[0.06] blur-[100px]" />

          <div className="relative">
            <img
              src="/logo-cf-wide-light.png"
              alt="ForgeAI"
              width={774}
              height={373}
              className="h-auto w-[150px] lg:w-[170px]"
            />

            <h1
              className="mt-7 max-w-xl text-[2rem] font-extrabold leading-[1.05] tracking-[-0.03em] text-[#F5F3EF] sm:text-[2.5rem] lg:mt-12 lg:text-[2.75rem] xl:text-[3.5rem]"
              style={displayFont}
            >
              Dari video panjang
              <br />
              jadi <span className="cf-auth-grad">klip viral.</span>
            </h1>

            <p className="mt-4 hidden max-w-md text-sm leading-relaxed text-[#9A96A8] sm:text-base lg:block">
              Upload sekali, biarkan AI memilih momen paling menarik dan merapikan subtitle untuk TikTok, Reels, dan Shorts.
            </p>

            <ul className="mt-10 hidden space-y-4 lg:block">
              {features.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3.5 text-sm font-medium text-[#D8D4E0]">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#26242F] bg-white/[0.03] text-[#FF8FBE]">
                    <Icon size={17} aria-hidden />
                  </span>
                  {text}
                </li>
              ))}
            </ul>

            <div className="mt-10 hidden lg:block">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9A96A8]">Gaya subtitle</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {subtitleChips.map((chip) => (
                  <span
                    key={chip.label}
                    className={`rounded-lg border px-3 py-1.5 text-[11px] font-black tracking-[0.12em] ${chip.className}`}
                  >
                    {chip.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* KANAN: form card */}
        <section className="flex flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12 lg:px-10 lg:py-16">
          <div className="w-full max-w-[420px] rounded-[22px] border border-[#26242F] bg-[#12111A] p-7 shadow-[0_30px_80px_-40px_rgba(124,58,237,0.35)] sm:p-8">
            <div>
              <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[#F5F3EF] sm:text-[28px]" style={displayFont}>
                {emailMode === 'login' ? 'Masuk ke ForgeAI' : 'Buat akun ForgeAI'}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#9A96A8]">
                {emailMode === 'login'
                  ? 'Lanjutkan bikin klip viral kamu.'
                  : 'Daftar gratis, dapatkan 2 kredit untuk 2 proyek.'}
              </p>
            </div>

            {notice && (
              <div className="mt-5 rounded-xl border border-[#6EE7B7]/25 bg-[#6EE7B7]/10 p-3 text-xs font-semibold leading-relaxed text-[#A7F3D0]" role="status">
                {notice}
              </div>
            )}

            {error && (
              <div className="mt-5 flex items-start gap-2 rounded-xl border border-[#EA4C89]/30 bg-[#EA4C89]/10 p-3 text-xs leading-relaxed text-[#FFB4C9]" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>{error}</span>
              </div>
            )}

            {otpStep ? (
              <div className="mt-6">
                <label htmlFor="lf-otp" className="block text-xs font-semibold text-[#D8D4E0]">
                  Kode OTP
                </label>
                <input
                  id="lf-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpCode}
                  disabled={loading || otpLocked}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleVerifyOtp();
                  }}
                  placeholder="000000"
                  className="mt-1.5 w-full rounded-xl border border-[#26242F] bg-[#0B0A11] px-4 py-3.5 text-center font-mono text-2xl tracking-[0.5em] text-[#F5F3EF] placeholder:text-[#4B4858] transition-colors focus:border-[#EA4C89] focus:outline-none focus:ring-2 focus:ring-[#EA4C89]/25 disabled:opacity-50"
                />
                <p className="mt-2 text-[11px] leading-relaxed text-[#9A96A8]">
                  Maksimal 5 kali percobaan. Jika 5 kali salah, verifikasi dikunci selama 24 jam.
                </p>

                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  disabled={loading || otpLocked || otpCode.length !== 6}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[linear-gradient(90deg,#EA4C89_0%,#7C3AED_100%)] px-4 py-3 text-[19px] font-bold leading-6 text-white shadow-[0_12px_30px_-12px_rgba(234,76,137,0.6)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                      <span>Memverifikasi...</span>
                    </>
                  ) : (
                    'Verifikasi & Lanjutkan'
                  )}
                </button>

                <div className="mt-4 flex items-center justify-between text-xs font-semibold">
                  <button
                    type="button"
                    onClick={backFromOtp}
                    className="text-[#9A96A8] transition-colors hover:text-[#F5F3EF]"
                  >
                    Ganti email / ulangi
                  </button>
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={loading || otpLocked || resendIn > 0}
                    className="text-[#FF8FBE] transition-colors hover:text-white disabled:cursor-not-allowed disabled:text-[#6F6B7C]"
                  >
                    {resendIn > 0 ? `Kirim ulang (${resendIn}s)` : 'Kirim ulang kode'}
                  </button>
                </div>
              </div>
            ) : (
            <>
            <div className="mt-6">
              <button
                type="button"
                onClick={handleGoogleButtonClick}
                disabled={loading}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#26242F] bg-[#0B0A11] px-4 py-3.5 text-sm font-semibold text-[#F5F3EF] transition-colors hover:border-[#3A3746] hover:bg-[#191722] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                ) : (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                )}
                <span>{loading ? 'Menghubungkan...' : 'Lanjutkan dengan Google'}</span>
              </button>
            </div>

            <div className="my-6 flex items-center gap-3">
              <span className="h-px flex-1 bg-[#26242F]" aria-hidden />
              <span className="text-xs font-medium text-[#9A96A8]">atau</span>
              <span className="h-px flex-1 bg-[#26242F]" />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleEmailAuth();
              }}
            >
              <div className="space-y-4">
                {emailMode === 'register' && (
                  <div className="space-y-1.5">
                    <label htmlFor="lf-name" className="block text-xs font-semibold text-[#D8D4E0]">Nama</label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6B7C]" aria-hidden />
                      <input
                        id="lf-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Nama (opsional)"
                        autoComplete="name"
                        className="w-full rounded-xl border border-[#26242F] bg-[#0B0A11] py-3 pl-11 pr-4 text-sm text-[#F5F3EF] placeholder:text-[#7C7889] transition-colors focus:border-[#EA4C89] focus:outline-none focus:ring-2 focus:ring-[#EA4C89]/25"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="lf-email" className="block text-xs font-semibold text-[#D8D4E0]">Email</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6B7C]" aria-hidden />
                    <input
                      id="lf-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      autoComplete="email"
                      className="w-full rounded-xl border border-[#26242F] bg-[#0B0A11] py-3 pl-11 pr-4 text-sm text-[#F5F3EF] placeholder:text-[#7C7889] transition-colors focus:border-[#EA4C89] focus:outline-none focus:ring-2 focus:ring-[#EA4C89]/25"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="lf-password" className="block text-xs font-semibold text-[#D8D4E0]">Password</label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6B7C]" aria-hidden />
                    <input
                      id="lf-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 8 karakter"
                      autoComplete={emailMode === 'login' ? 'current-password' : 'new-password'}
                      className="w-full rounded-xl border border-[#26242F] bg-[#0B0A11] py-3 pl-11 pr-4 text-sm text-[#F5F3EF] placeholder:text-[#7C7889] transition-colors focus:border-[#EA4C89] focus:outline-none focus:ring-2 focus:ring-[#EA4C89]/25"
                    />
                  </div>
                </div>
              </div>

              {emailMode === 'login' && (
                <div className="mt-3 text-right">
                  <Link href="/forgot-password" className="text-xs font-semibold text-[#FF8FBE] transition-colors hover:text-white">
                    Lupa password?
                  </Link>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[linear-gradient(90deg,#EA4C89_0%,#7C3AED_100%)] px-4 py-3 text-[19px] font-bold leading-6 text-white shadow-[0_12px_30px_-12px_rgba(234,76,137,0.6)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                    <span>Memproses...</span>
                  </>
                ) : (
                  emailMode === 'login' ? 'Masuk' : 'Daftar & Dapatkan 2 Kredit'
                )}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setEmailMode(emailMode === 'login' ? 'register' : 'login');
                setError(null);
              }}
              className="mt-5 w-full text-center text-xs font-semibold text-[#9A96A8] transition-colors hover:text-[#F5F3EF]"
            >
              {emailMode === 'login' ? (
                <>Belum punya akun? <span className="text-[#FF8FBE]">Daftar gratis</span></>
              ) : (
                <>Sudah punya akun? <span className="text-[#FF8FBE]">Masuk di sini</span></>
              )}
            </button>

            </>
            )}

            <p className="mt-6 border-t border-[#26242F] pt-5 text-center text-[11px] leading-relaxed text-[#9A96A8]">
              Dengan masuk, kamu setuju dengan{' '}
              <Link href="/terms" className="text-[#D8D4E0] underline underline-offset-2 transition-colors hover:text-[#F5F3EF]">
                Syarat Layanan
              </Link>{' '}
              dan{' '}
              <Link href="/privacy" className="text-[#D8D4E0] underline underline-offset-2 transition-colors hover:text-[#F5F3EF]">
                Kebijakan Privasi
              </Link>
              .
            </p>
          </div>

          <Link
            href="/home"
            className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A96A8] transition-colors hover:text-[#F5F3EF]"
          >
            <ArrowLeft size={14} aria-hidden />
            Kembali ke beranda
          </Link>
        </section>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col items-center justify-center space-y-4 bg-[#07060B] p-6 text-[#F5F3EF]">
          <Loader2 className="h-10 w-10 animate-spin text-[#EA4C89]" aria-hidden />
          <p className="text-sm font-semibold text-[#9A96A8]">Memuat...</p>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
