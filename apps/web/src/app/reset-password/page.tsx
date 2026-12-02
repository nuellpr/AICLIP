'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { getApiUrl } from '@/lib/api';
import { ClipForgeLogo } from '@/components/clipforge/Logo';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Password minimal 8 karakter');
    if (password !== confirm) return setError('Konfirmasi password tidak sama');
    setLoading(true);
    try {
      const res = await fetch(getApiUrl('/api/auth/reset-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal reset password');
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal reset password');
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
        <h1 className="mt-6 text-2xl font-black">Buat password baru</h1>

        {done ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl bg-[#DBF3E8] p-3 text-xs font-semibold text-[#14532D]">
              Password berhasil diganti. Silakan masuk dengan password baru.
            </div>
            <Link href="/login" className="block text-center text-xs font-semibold text-[#EA4C89]">
              Masuk sekarang
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password baru (min. 8 karakter)"
              className="w-full rounded-xl border border-[var(--db-line)] bg-[var(--db-panel)] px-4 py-3 text-sm focus:border-[#EA4C89] focus:outline-none"
            />
            <input
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Ulangi password baru"
              className="w-full rounded-xl border border-[var(--db-line)] bg-[var(--db-panel)] px-4 py-3 text-sm focus:border-[#EA4C89] focus:outline-none"
            />
            {error && <p className="text-xs text-[#B42318]">{error}</p>}
            <button
              type="submit"
              disabled={loading || !token}
              className="w-full rounded-full bg-[#0D0C22] px-4 py-3 text-sm font-extrabold text-white hover:bg-[#EA4C89] disabled:opacity-50"
            >
              {loading ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : 'Simpan Password'}
            </button>
            {!token && <p className="text-xs text-[#B42318]">Link reset tidak valid.</p>}
            <Link href="/login" className="block text-center text-xs font-semibold text-[#EA4C89]">
              Kembali ke login
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--db-cream)]">
          <Loader2 className="h-8 w-8 animate-spin text-[#EA4C89]" />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
