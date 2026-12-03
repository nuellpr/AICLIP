'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  PlusCircle,
  CreditCard,
  Settings,
  LogOut,
  FolderKanban,
  Shield,
  Mail,
  Menu,
  X,
} from 'lucide-react';
import { getStoredUser, setAuthSession, clearAuthSession, AuthUser } from '@/lib/auth';
import { apiFetch } from '@/lib/api';

const PLAN_CREDITS: Record<string, number> = { FREE: 2, STANDAR: 30, CREATOR: 30, PRO: 100 };

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/dashboard/new', label: 'Proyek Baru', icon: PlusCircle },
  { href: '/dashboard/billing', label: 'Billing', icon: CreditCard },
  { href: '/dashboard/settings', label: 'Pengaturan', icon: Settings },
  { href: '/dashboard/library', label: 'Penyimpanan', icon: FolderKanban },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isEditor = pathname?.startsWith('/dashboard/project/') ?? false;

  const [user, setUser] = useState<AuthUser | null>(null);
  const [credits, setCredits] = useState<number>(0);
  const [plan, setPlan] = useState<string>('FREE');
  const [verificationSent, setVerificationSent] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const currentUser = getStoredUser();

    // Guard: redirect to login if not authenticated
    if (!currentUser) {
      router.push('/login');
      return;
    }

    setUser(currentUser);
    fetchUserCredits();

    // Refresh user session from backend via cookie HttpOnly
    apiFetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          setAuthSession('', data.user);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tutup drawer setiap pindah halaman.
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const fetchUserCredits = async () => {
    try {
      const res = await apiFetch('/api/payment/subscription');
      if (res.ok) {
        const data = await res.json();
        if (data.subscription) {
          setCredits(data.subscription.credits);
          if (data.subscription.plan) setPlan(data.subscription.plan);
        }
      }
    } catch (e) {
      console.error('Failed to fetch user credits:', e);
    }
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch (_e) {
      /* cookie tetap dibersihkan di server saat mungkin */
    }
    clearAuthSession();
    router.push('/login');
  };

  const handleResendVerification = async () => {
    setSendingVerification(true);
    try {
      const res = await apiFetch('/api/auth/resend-verification', { method: 'POST' });
      if (res.ok) setVerificationSent(true);
    } finally {
      setSendingVerification(false);
    }
  };

  const userInitial = user?.name ? user.name.substring(0, 2).toUpperCase() : 'DU';
  const totalCredits = Math.max(PLAN_CREDITS[plan] ?? 5, credits, 1);
  const creditPercent = Math.min(100, Math.round((credits / totalCredits) * 100));

  // Editor punya shell sendiri (topbar 64px + 3 kolom) agar layar penuh.
  if (isEditor) {
    return <div className="cf-app min-h-screen bg-[#07060B] text-[#F5F3EF]">{children}</div>;
  }

  const sidebar = (
    <SidebarContent
      pathname={pathname}
      user={user}
      userInitial={userInitial}
      credits={credits}
      totalCredits={totalCredits}
      creditPercent={creditPercent}
      onLogout={handleLogout}
    />
  );

  return (
    <div className="cf-app min-h-screen bg-[#07060B] text-[var(--ink)]">
      {/* Topbar mobile */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-[#26242F] bg-[#07060B]/95 px-4 backdrop-blur md:hidden">
        <Link href="/dashboard" aria-label="Dashboard ForgeAI" className="flex items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-cf-wide-light.png" alt="ForgeAI" className="h-auto w-[120px]" />
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Buka menu navigasi"
          aria-expanded={drawerOpen}
          className="rounded-xl border border-[#26242F] bg-[#12111A] p-2 text-[#F5F3EF] transition-colors hover:border-[#EA4C89]/50 hover:text-[#EA4C89]"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Sidebar desktop (248px, fixed) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-[#26242F] bg-[#0F0E16] p-5 md:flex">
        {sidebar}
      </aside>

      {/* Drawer mobile */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Tutup menu navigasi"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
            className="relative flex h-full w-[248px] flex-col border-r border-[#26242F] bg-[#0F0E16] p-5"
          >
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Tutup menu"
              className="absolute right-3 top-3 rounded-lg p-1.5 text-[#9A96A8] transition-colors hover:bg-white/5 hover:text-[#F5F3EF]"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="min-h-screen md:pl-[248px]">
        <main className="mx-auto w-full max-w-[1240px] p-4 pb-10 sm:p-6 md:p-8">
          {user && !user.emailVerifiedAt && (
            <div className="mb-6 flex flex-col gap-3 rounded-xl border border-[#FBBF24]/30 bg-[#FBBF24]/10 p-4 text-sm text-[#FBBF24] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">Verifikasi email untuk mengaktifkan 2 kredit gratis.</p>
                  <p className="mt-0.5 text-xs text-[#FBBF24]/80">Cek inbox atau kirim ulang link verifikasi.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={sendingVerification || verificationSent}
                className="shrink-0 rounded-full bg-[#FBBF24] px-4 py-2 text-xs font-bold text-[#2A2412] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {verificationSent ? 'Terkirim' : sendingVerification ? 'Mengirim...' : 'Kirim ulang'}
              </button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

function SidebarContent({
  pathname,
  user,
  userInitial,
  credits,
  totalCredits,
  creditPercent,
  onLogout,
}: {
  pathname: string | null;
  user: AuthUser | null;
  userInitial: string;
  credits: number;
  totalCredits: number;
  creditPercent: number;
  onLogout: () => void;
}) {
  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === '/dashboard' : !!pathname?.startsWith(href);

  return (
    <>
      <Link href="/dashboard" className="mb-8 block px-1" aria-label="Dashboard ForgeAI">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-cf-wide-light.png" alt="ForgeAI" className="h-auto w-40" />
      </Link>

      <nav className="flex flex-col gap-1.5" aria-label="Navigasi dashboard">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${
                active
                  ? 'bg-[#EA4C89]/15 text-[#EA4C89]'
                  : 'text-[#9A96A8] hover:bg-white/5 hover:text-[#F5F3EF]'
              }`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span>{label}</span>
            </Link>
          );
        })}

        {user?.role === 'ADMIN' && (
          <Link
            href="/dashboard/admin"
            aria-current={isActive('/dashboard/admin') ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${
              isActive('/dashboard/admin')
                ? 'bg-[#EA4C89]/15 text-[#EA4C89]'
                : 'text-[#9A96A8] hover:bg-white/5 hover:text-[#F5F3EF]'
            }`}
          >
            <Shield className="h-[18px] w-[18px] shrink-0" />
            <span>Console Admin</span>
          </Link>
        )}
      </nav>

      <div className="mt-auto space-y-4 pt-6">
        <div className="rounded-2xl border border-[#26242F] bg-[#14131D] p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9A96A8]">Kredit AI</p>
          <p
            className="mt-1 text-3xl font-extrabold leading-none text-[#F5F3EF]"
            style={{ fontFamily: 'var(--font-space-grotesk), system-ui, sans-serif' }}
          >
            {credits}
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#26242F]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] transition-[width] duration-500"
              style={{ width: `${creditPercent}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-[#9A96A8]">
            {credits} / {totalCredits} kredit
          </p>
        </div>

        <div className="flex items-center gap-3">
          {user?.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.image}
              alt={user.name || 'User'}
              className="h-9 w-9 shrink-0 rounded-full border border-[#26242F] object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-[#EA4C89] to-[#7C3AED] text-xs font-bold text-white">
              {userInitial}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#F5F3EF]">{user?.name || 'Demo User'}</p>
            <p className="truncate text-[11px] text-[#9A96A8]">{user?.email || 'demo@forgeai.web.id'}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Keluar dari akun"
            title="Keluar"
            className="shrink-0 rounded-lg p-2 text-[#9A96A8] transition-colors hover:bg-white/5 hover:text-[#EA4C89]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  );
}
