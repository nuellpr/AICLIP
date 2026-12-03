'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, Loader2, Mail } from 'lucide-react';
import { getApiUrl } from '@/lib/api';

const displayFont = { fontFamily: 'var(--font-space-grotesk), system-ui, sans-serif' } as React.CSSProperties;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch(getApiUrl('/api/auth/forgot-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email }),
      });
      if (!res.ok) throw new Error('Gagal mengirim email reset');
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim email reset');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cf-auth flex min-h-screen flex-col items-center justify-center bg-[#07060B] p-5 text-[#F5F3EF] selection:bg-[#EA4C89] selection:text-white sm:p-6">
      <div aria-hidden className="pointer-events-none fixed left-1/2 top-0 h-80 w-80 -translate-x-1/2 rounded-full bg-[#7C3AED]/15 blur-[120px]" />
      <div className="relative w-full max-w-[420px] rounded-[22px] border border-[#26242F] bg-[#12111A] p-7 shadow-[0_30px_80px_-40px_rgba(124,58,237,0.35)] sm:p-8">
        <Link href="/home" className="inline-block">
          <img src="/logo-cf-wide-light.png" alt="ForgeAI" width={774} height={373} className="h-auto w-[150px]" />
        </Link>

        <h1 className="mt-7 text-2xl font-extrabold tracking-[-0.02em] text-[#F5F3EF] sm:text-[28px]" style={displayFont}>
          Lupa password?
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#9A96A8]">
          Masukkan email akunmu. Kami kirim link untuk membuat password baru.
        </p>

        {sent ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-[#6EE7B7]/25 bg-[#6EE7B7]/10 p-3 text-xs font-semibold leading-relaxed text-[#A7F3D0]" role="status">
              Kalau email terdaftar, link reset sudah dikirim. Cek inbox dan spam.
            </div>
            <Link
              href="/login"
              className="flex w-full items-center justify-center rounded-xl bg-[linear-gradient(90deg,#EA4C89_0%,#7C3AED_100%)] px-4 py-3 text-sm font-bold text-white transition hover:brightness-110"
            >
              Kembali ke login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="fp-email" className="block text-xs font-semibold text-[#D8D4E0]">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6B7C]" aria-hidden />
                <input
                  id="fp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  autoComplete="email"
                  className="w-full rounded-xl border border-[#26242F] bg-[#0B0A11] py-3 pl-11 pr-4 text-sm text-[#F5F3EF] placeholder:text-[#7C7889] transition-colors focus:border-[#EA4C89] focus:outline-none focus:ring-2 focus:ring-[#EA4C89]/25"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-[#EA4C89]/30 bg-[#EA4C89]/10 p-3 text-xs leading-relaxed text-[#FFB4C9]" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[linear-gradient(90deg,#EA4C89_0%,#7C3AED_100%)] px-4 py-3 text-sm font-bold text-white shadow-[0_12px_30px_-12px_rgba(234,76,137,0.6)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : 'Kirim Link Reset'}
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-[#26242F] pt-5">
          <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A96A8] transition-colors hover:text-[#F5F3EF]">
            <ArrowLeft size={14} aria-hidden />
            Kembali ke login
          </Link>
        </div>
      </div>
    </div>
  );
}
