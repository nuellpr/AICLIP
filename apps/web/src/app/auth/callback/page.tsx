'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { setAuthSession, clearAuthSession } from '@/lib/auth';
import { apiFetch } from '@/lib/api';
import { Loader2, AlertCircle } from 'lucide-react';
import Link from 'next/link';

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = searchParams.get('token');
    const userStr = searchParams.get('user');
    const err = searchParams.get('error');

    const fail = (message: string) => {
      clearAuthSession();
      setError(message);
      setTimeout(() => router.push(`/login?error=${encodeURIComponent(message)}`), 1500);
    };

    if (err) {
      setError(decodeURIComponent(err));
      setTimeout(() => router.push(`/login?error=${encodeURIComponent(err)}`), 2000);
      return;
    }

    // Legacy redirect yang masih membawa user di URL.
    if (token && userStr) {
      try {
        const user = JSON.parse(decodeURIComponent(userStr));
        setAuthSession('', user);
        router.replace('/dashboard');
      } catch {
        fail('Gagal memproses sesi login Google');
      }
      return;
    }

    // Sesi baru: token ada di cookie HttpOnly, cukup ambil profil.
    const request = token
      ? fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include',
        })
      : apiFetch('/api/auth/me');

    request
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('me failed'))))
      .then((data) => {
        if (!data?.user) throw new Error('no user in me');
        setAuthSession('', data.user);
        router.replace('/dashboard');
      })
      .catch(() => fail('Gagal memproses sesi login Google'));
  }, [searchParams, router]);

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--db-panel)] text-[var(--ink)] flex flex-col items-center justify-center p-6 space-y-4">
        <div className="p-3 rounded-full bg-[#FDE3E1] border border-[#FDE3E1]">
          <AlertCircle className="w-8 h-8 text-[#B42318]" />
        </div>
        <p className="text-sm font-bold text-[#B42318] text-center max-w-md">{error}</p>
        <p className="text-xs text-[var(--db-gray)]">Mengalihkan ke halaman login...</p>
        <Link href="/login" className="text-xs text-[#EA4C89] underline">
          Kembali ke Login
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--db-panel)] text-[var(--ink)] flex flex-col items-center justify-center p-6 space-y-4">
      <Loader2 className="w-10 h-10 animate-spin text-[#EA4C89]" />
      <p className="text-sm font-semibold text-[var(--db-gray)]">Menghubungkan Akun Google Anda...</p>
      <p className="text-xs text-[var(--db-gray)]">Mohon tunggu, sedang menyiapkan dashboard</p>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--db-panel)] text-[var(--ink)] flex flex-col items-center justify-center p-6 space-y-4">
          <Loader2 className="w-10 h-10 animate-spin text-[#EA4C89]" />
          <p className="text-sm font-semibold text-[var(--db-gray)]">Memuat...</p>
        </div>
      }
    >
      <AuthCallbackContent />
    </Suspense>
  );
}
