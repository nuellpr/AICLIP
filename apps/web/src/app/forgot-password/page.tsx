'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { getApiUrl } from '@/lib/api';
import { ClipForgeLogo } from '@/components/clipforge/Logo';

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
    <div className="flex min-h-screen items-center justify-center bg-[var(--db-cream)] p-6 text-[var(--ink)]">
      <div className="w-full max-w-sm rounded-3xl border border-[var(--db-line)] bg-[var(--db-panel)] p-8 shadow-xl">
        <div className="flex justify-center">
          <ClipForgeLogo compact />
        </div>
        <h1 className="mt-6 text-2xl font-black">Lupa password?</h1>
        <p className="mt-2 text-sm text-[var(--db-gray)]">
          Masukkan email akunmu. Kami kirim link untuk membuat password baru.
        </p>

        {sent ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl bg-[#DBF3E8] p-3 text-xs font-semibold text-[#14532D]">
              Kalau email terdaftar, link reset sudah dikirim. Cek inbox dan spam.
            </div>
            <Link href="/login" className="block text-center text-xs font-semibold text-[#EA4C89]">
              Kembali ke login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full rounded-xl border border-[var(--db-line)] bg-[var(--db-panel)] px-4 py-3 text-sm focus:border-[#EA4C89] focus:outline-none"
            />
            {error && <p className="text-xs text-[#B42318]">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#0D0C22] px-4 py-3 text-sm font-extrabold text-white hover:bg-[#EA4C89] disabled:opacity-50"
            >
              {loading ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : 'Kirim Link Reset'}
            </button>
            <Link href="/login" className="block text-center text-xs font-semibold text-[#EA4C89]">
              Kembali ke login
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
