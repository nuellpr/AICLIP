'use client';

import React, { useState, useEffect, useRef } from 'react';
import { CreditCard, Check, Zap, Sparkles, Clock, ArrowRight, ShieldCheck, RefreshCw, AlertCircle, CheckCircle2, Coins, Wallet } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface Transaction {
  id: string;
  orderId: string;
  plan: string;
  amount: number;
  creditsAdded: number;
  status: string;
  paymentType: string | null;
  snapUrl: string | null;
  createdAt: string;
}

interface Subscription {
  id: string;
  plan: string;
  status: string;
  credits: number;
}

const PLAN_CREDITS: Record<string, number> = { FREE: 2, STANDAR: 30, CREATOR: 30, PRO: 100 };

const PLAN_LABELS: Record<string, string> = {
  FREE: 'Free',
  STANDAR: 'Standar',
  CREATOR: 'Creator',
  PRO: 'Pro',
};

const SUBSCRIPTION_PLANS = [
  {
    id: 'STANDAR',
    name: 'Standar',
    price: 30000,
    description: 'Cocok untuk kreator konten harian TikTok & Shorts.',
    accent: '#EA4C89',
    popular: true,
    benefits: [
      '30 Kredit AI Video',
      'Akses Semua Model AI (DeepSeek, Gemini, GPT-4o)',
      'Export Video 1080p HD Tanpa Watermark',
      'Auto Subtitle Bahasa Gaul & Animasi',
    ],
  },
  {
    id: 'PRO',
    name: 'Pro',
    price: 50000,
    description: 'Untuk kreator konten yang lebih produktif & agensi kecil.',
    accent: '#7C3AED',
    popular: false,
    benefits: [
      '100 Kredit AI Video',
      'Prioritas Render Antrean Cepat',
      'Akses Semua Fitur Re-framing 9:16',
      'Dukungan Pelanggan VIP',
    ],
  },
];

export default function BillingPage() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState<string>('');
  const [promoStatus, setPromoStatus] = useState<{ valid: boolean; message: string } | null>(null);
  const [checkingPromo, setCheckingPromo] = useState<boolean>(false);

  const checkPromo = async () => {
    const code = promoCode.trim();
    if (!code) return;
    setCheckingPromo(true);
    setPromoStatus(null);
    try {
      const res = await apiFetch(`/api/payment/promo/${encodeURIComponent(code)}`);
      const data = await res.json();
      setPromoStatus(
        data.valid
          ? { valid: true, message: `Kode aktif — diskon ${Math.round((data.discount || 0) * 100)}%` }
          : { valid: false, message: data.reason || 'Kode tidak berlaku' },
      );
    } catch {
      setPromoStatus({ valid: false, message: 'Gagal memeriksa kode, coba lagi' });
    } finally {
      setCheckingPromo(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async (silent: boolean = false): Promise<Transaction[] | null> => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [subRes, txRes] = await Promise.all([
        apiFetch('/api/payment/subscription'),
        apiFetch('/api/payment/history'),
      ]);

      if (subRes.ok) {
        const subData = await subRes.json();
        setSubscription(subData.subscription);
      }

      if (txRes.ok) {
        const txData = await txRes.json();
        setTransactions(txData.transactions || []);
        return txData.transactions as Transaction[];
      }
      return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      console.error('Error fetching billing data:', err);
      setError('Gagal memuat data billing');
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // Polling status pembayaran: cek tiap 5s maksimal 3 menit sampai ada settlement
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startPaymentPolling = (orderId: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    let ticks = 0;
    pollRef.current = setInterval(async () => {
      ticks++;
      // Fallback pull-verify: cek & settle order ini langsung via API (webhook bisa gagal parsing)
      try {
        await apiFetch(`/api/payment/verify/${encodeURIComponent(orderId)}`);
      } catch { /* abaikan — cek berikutnya */ }
      const txs = await fetchData(true);
      // Stop hanya jika transaksi YANG DIBELI sekarang sudah settlement
      if (txs?.some(t => t.orderId === orderId && t.status === 'SETTLEMENT') || ticks >= 36) {
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = null;
      }
    }, 5000);
  };

  useEffect(() => () => {
    if (pollRef.current) clearInterval(pollRef.current);
  }, []);

  const handleBuyPlan = async (planId: string) => {
    setCheckoutLoading(planId);
    setError(null);
    // Buka tab sebelum await agar tidak kena popup blocker (user activation hangus setelah await)
    const payWindow = typeof window !== 'undefined' ? window.open('', '_blank') : null;
    try {
      const res = await apiFetch('/api/payment/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId, promoCode: promoCode.trim() || undefined }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal membuat sesi pembayaran');
      }

      // Open iPaymu/Mayar payment page (QRIS, VA, e-wallet, Alfamart, dll)
      if (data.paymentUrl) {
        if (payWindow) {
          payWindow.location.href = data.paymentUrl;
        } else {
          window.open(data.paymentUrl, '_blank');
        }
        startPaymentPolling(data.orderId);
      } else {
        payWindow?.close();
        throw new Error('Metode pembayaran tidak tersedia');
      }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      console.error('Checkout error:', err);
      payWindow?.close();
      setError(err.message || 'Terjadi kesalahan saat memproses checkout');
    } finally {
      setCheckoutLoading(null);
    }
  };

  const formatRupiah = (number: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(number);
  };

  const getStatusBadge = (status: string) => {
    switch (status.toUpperCase()) {
      case 'SETTLEMENT':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#6EE7B7]/25 bg-[#6EE7B7]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#6EE7B7]">
            <CheckCircle2 className="h-3 w-3" /> Berhasil
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#FBBF24]/25 bg-[#FBBF24]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#FBBF24]">
            <Clock className="h-3 w-3" /> Pending
          </span>
        );
      case 'EXPIRED':
      case 'FAILED':
      case 'CANCELLED':
      case 'DENIED':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#F87171]/25 bg-[#F87171]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#F87171]">
            <AlertCircle className="h-3 w-3" /> Gagal
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#26242F] bg-[#14131D] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#9A96A8]">
            {status}
          </span>
        );
    }
  };

  const activePlan = (subscription?.plan || 'FREE').toUpperCase();
  const credits = subscription?.credits ?? 0;
  const totalCredits = Math.max(PLAN_CREDITS[activePlan] ?? 0, credits, 1);
  const creditPercent = Math.min(100, Math.round((credits / totalCredits) * 100));
  const activePlanLabel = PLAN_LABELS[activePlan] || activePlan;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#26242F] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#EA4C89]">Akun / Billing</p>
          <h1
            className="mt-2 flex items-center gap-2.5 text-3xl font-extrabold tracking-tight text-[#F5F3EF]"
            style={{ fontFamily: 'var(--font-space-grotesk), system-ui, sans-serif' }}
          >
            <CreditCard className="h-7 w-7 shrink-0 text-[#EA4C89]" />
            Langganan & Kredit
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#9A96A8]">
            Top-up kredit AI atau pilih paket bulanan. Pembayaran via QRIS, GoPay, transfer bank, dan kartu kredit.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchData()}
          disabled={loading}
          className="inline-flex w-fit items-center gap-2 rounded-full border border-[#26242F] bg-[#14131D] px-4 py-2.5 text-xs font-semibold text-[#F5F3EF] transition-colors hover:border-[#EA4C89]/45 hover:text-[#EA4C89] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-[#F87171]/30 bg-[#F87171]/10 px-4 py-3.5 text-sm font-medium text-[#FCA5A5]">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </div>
      )}

      {/* Kredit + paket aktif */}
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="relative overflow-hidden rounded-[20px] border border-[#26242F] bg-[#12111A] p-5 sm:p-6 lg:col-span-2">
          <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#EA4C89]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-[#7C3AED]/20 blur-3xl" />

          <div className="relative">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#9A96A8]">
                  <Coins className="h-3.5 w-3.5 text-[#EA4C89]" /> Kredit AI Tersisa
                </p>
                <p className="cf-display mt-2 text-5xl font-extrabold leading-none text-[#F5F3EF] sm:text-6xl">
                  {loading && !subscription ? '—' : credits}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EA4C89]/30 bg-[#EA4C89]/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[#F9A8D4]">
                Paket {activePlanLabel}
              </span>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between gap-3 text-[11px] font-semibold text-[#9A96A8]">
                <span>{credits} / {totalCredits} kredit</span>
                <span>{creditPercent}% tersisa</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#26242F]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] transition-[width] duration-500"
                  style={{ width: `${creditPercent}%` }}
                />
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2 border-t border-[#26242F] pt-4 text-xs text-[#9A96A8] sm:flex-row sm:items-center sm:justify-between">
              <p>1 kredit = 1 proyek (1 URL YouTube menghasilkan 3 klip viral).</p>
              <p className="inline-flex items-center gap-1.5 font-semibold text-[#6EE7B7]">
                <ShieldCheck className="h-4 w-4 shrink-0" /> Pembayaran aman via Mayar
              </p>
            </div>
          </div>
        </section>

        <section className="flex flex-col rounded-[20px] border border-[#26242F] bg-[#14131D] p-5 sm:p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9A96A8]">Paket Aktif</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h2 className="cf-display text-2xl font-extrabold text-[#F5F3EF]">{activePlanLabel}</h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#6EE7B7]/25 bg-[#6EE7B7]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#6EE7B7]">
              <Check className="h-2.5 w-2.5" /> Aktif
            </span>
          </div>
          <p className="mt-1 text-xs capitalize text-[#9A96A8]">
            Status langganan: {(subscription?.status || 'aktif').toLowerCase()}
          </p>

          <ul className="mt-4 space-y-2.5 text-xs text-[#9A96A8]">
            <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#6EE7B7]" /> {credits} kredit tersedia</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#6EE7B7]" /> Akses semua model AI</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#6EE7B7]" /> Export 1080p tanpa watermark</li>
          </ul>

          <a
            href="#paket"
            className="mt-auto inline-flex items-center gap-1.5 pt-5 text-xs font-bold text-[#EA4C89] transition-colors hover:text-[#F472B6]"
          >
            Lihat semua paket <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </section>
      </div>

      {/* Paket langganan */}
      <section id="paket" className="space-y-4 scroll-mt-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#F5F3EF]">
              <Sparkles className="h-5 w-5 text-[#7C3AED]" />
              Paket Berlangganan Hemat
            </h2>
            <p className="mt-1 text-xs text-[#9A96A8]">Alokasi kredit lebih besar dengan harga lebih terjangkau.</p>
          </div>

          <div className="w-full sm:w-auto">
            <label htmlFor="promo-code" className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-[#9A96A8]">
              Kode Promo <span className="font-medium normal-case tracking-normal text-[#6E6D7A]">(opsional)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="promo-code"
                type="text"
                value={promoCode}
                onChange={(e) => { setPromoCode(e.target.value.toUpperCase()); setPromoStatus(null); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); checkPromo(); } }}
                placeholder="Mis. FORGE1"
                maxLength={20}
                className="cf-field w-full py-2 text-xs font-bold tracking-wider sm:w-40"
              />
              <button
                type="button"
                onClick={checkPromo}
                disabled={!promoCode.trim() || checkingPromo}
                className="shrink-0 rounded-full border border-[#26242F] bg-[#14131D] px-4 py-2 text-xs font-bold text-[#F5F3EF] transition-colors hover:border-[#EA4C89]/50 hover:text-[#EA4C89] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {checkingPromo ? '...' : 'Cek'}
              </button>
            </div>
            {promoStatus && (
              <p className={`mt-1.5 text-xs font-semibold ${promoStatus.valid ? 'text-[#6EE7B7]' : 'text-[#F87171]'}`}>
                {promoStatus.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {SUBSCRIPTION_PLANS.map((plan) => {
            const isActive = activePlan === plan.id;
            const isBuying = checkoutLoading === plan.id;

            return (
              <div
                key={plan.id}
                className={`relative flex flex-col rounded-[20px] border bg-[#12111A] p-5 transition-colors sm:p-6 ${
                  isActive ? 'border-[#EA4C89]/60' : 'border-[#26242F] hover:border-[#3A3747]'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="cf-display text-xl font-extrabold" style={{ color: plan.accent }}>{plan.name}</h3>
                  {plan.popular && (
                    <span className="rounded-full border border-[#EA4C89]/25 bg-[#EA4C89]/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#F9A8D4]">
                      Paling populer
                    </span>
                  )}
                  {isActive && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#6EE7B7]/25 bg-[#6EE7B7]/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#6EE7B7]">
                      <Check className="h-2.5 w-2.5" /> Paket aktif
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="cf-display text-3xl font-extrabold text-[#F5F3EF]">{formatRupiah(plan.price)}</span>
                  <span className="text-xs text-[#9A96A8]">/ bulan</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#9A96A8]">{plan.description}</p>

                <ul className="my-5 space-y-2.5 border-t border-[#26242F] pt-5">
                  {plan.benefits.map((benefit) => (
                    <li key={benefit} className="flex items-start gap-2.5 text-xs text-[#F5F3EF]">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: plan.accent }} />
                      <span className="leading-relaxed">{benefit}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => handleBuyPlan(plan.id)}
                  disabled={isBuying}
                  className="mt-auto flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-5 py-3 text-sm font-extrabold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isBuying ? 'Memproses...' : isActive ? 'Perpanjang Paket' : `Pilih Paket ${plan.name}`}
                  {!isBuying && <ArrowRight className="h-4 w-4" />}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Top-up */}
      <section className="space-y-4 border-t border-[#26242F] pt-6">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#F5F3EF]">
            <Zap className="h-5 w-5 text-[#FBBF24]" />
            Top-Up Kredit Instan
          </h2>
          <p className="mt-1 text-xs text-[#9A96A8]">Butuh kredit tambahan tanpa langganan bulanan? Isi ulang kapan saja.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            { id: 'TOPUP_30', credits: 30, price: 29000, note: 'Berlaku selamanya tanpa kadaluarsa' },
            { id: 'TOPUP_100', credits: 100, price: 79000, note: 'Hemat 20% dibanding eceran' },
          ].map((topup) => {
            const isBuying = checkoutLoading === topup.id;
            return (
              <div key={topup.id} className="flex items-center justify-between gap-4 rounded-2xl border border-[#26242F] bg-[#14131D] p-4 transition-colors hover:border-[#FBBF24]/35 sm:p-5">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-bold text-[#F5F3EF]">
                    <Wallet className="h-4 w-4 shrink-0 text-[#FBBF24]" />
                    Top-Up {topup.credits} Kredit
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#9A96A8]">{topup.note}</p>
                  <p className="cf-display mt-2 text-lg font-extrabold text-[#FBBF24]">{formatRupiah(topup.price)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleBuyPlan(topup.id)}
                  disabled={isBuying}
                  className="shrink-0 rounded-full border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-4 py-2.5 text-xs font-bold text-[#FBBF24] transition-colors hover:bg-[#FBBF24]/20 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isBuying ? '...' : 'Beli'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Riwayat transaksi */}
      <section className="space-y-4 border-t border-[#26242F] pt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#F5F3EF]">Riwayat Transaksi</h2>
          <span className="rounded-full border border-[#26242F] bg-[#14131D] px-2.5 py-1 text-[10px] font-semibold text-[#9A96A8]">
            {transactions.length} transaksi
          </span>
        </div>

        {transactions.length === 0 ? (
          <div className="rounded-2xl border border-[#26242F] bg-[#12111A] px-6 py-10 text-center">
            <Clock className="mx-auto h-6 w-6 text-[#6E6D7A]" />
            <p className="mt-3 text-sm font-semibold text-[#F5F3EF]">Belum ada transaksi</p>
            <p className="mt-1 text-xs text-[#9A96A8]">Riwayat pembelian kredit akan muncul di sini.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#26242F] bg-[#12111A]">
            <ul className="divide-y divide-[#26242F]">
              {transactions.map((tx) => (
                <li key={tx.id} className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-white/[0.03] sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[#F5F3EF]">{tx.plan}</p>
                      {getStatusBadge(tx.status)}
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-[#9A96A8]" title={tx.orderId}>
                      {tx.orderId}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#9A96A8]">
                      <time suppressHydrationWarning dateTime={tx.createdAt}>{new Date(tx.createdAt).toLocaleDateString('id-ID')}</time>
                      <span className="mx-1.5 text-[#3A3747]">·</span>
                      <span className="font-semibold text-[#6EE7B7]">+{tx.creditsAdded} kredit</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                    <p className="cf-display text-sm font-extrabold text-[#F5F3EF]">{formatRupiah(tx.amount)}</p>
                    {tx.status === 'PENDING' && tx.snapUrl && (
                      <a
                        href={tx.snapUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full bg-[#EA4C89] px-3 py-1.5 text-[11px] font-bold text-white transition-opacity hover:opacity-90"
                      >
                        Bayar Sekarang
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
