'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  Video,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Folder,
  Clapperboard,
  Coins,
  ArrowRight,
  Trash2,
  X,
} from 'lucide-react';
import { getStoredUser } from '@/lib/auth';
import { apiFetch } from '@/lib/api';

const THUMB_GRADIENTS = [
  'bg-[radial-gradient(circle_at_30%_20%,rgba(234,76,137,0.55),transparent_60%),linear-gradient(135deg,#2A1430,#14131D)]',
  'bg-[radial-gradient(circle_at_70%_20%,rgba(124,58,237,0.55),transparent_60%),linear-gradient(135deg,#1B1533,#14131D)]',
  'bg-[radial-gradient(circle_at_30%_80%,rgba(110,231,183,0.4),transparent_60%),linear-gradient(135deg,#10281F,#14131D)]',
  'bg-[radial-gradient(circle_at_70%_70%,rgba(251,191,36,0.4),transparent_60%),linear-gradient(135deg,#2A2412,#14131D)]',
];

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function sourceLabel(project: { sourceUrl?: string | null; sourceType?: string | null }) {
  if (project.sourceUrl) {
    return project.sourceUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  }
  if (project.sourceType === 'UPLOAD') return 'Upload file';
  return 'Sumber tidak tersedia';
}

function statusMeta(status?: string) {
  if (status === 'READY') {
    return { label: 'Siap', className: 'bg-[#6EE7B7]/12 text-[#6EE7B7] border-[#6EE7B7]/25', Icon: CheckCircle2 };
  }
  if (status === 'FAILED' || status === 'CANCELLED') {
    return { label: 'Gagal', className: 'bg-[#F87171]/10 text-[#F87171] border-[#F87171]/25', Icon: AlertCircle };
  }
  return { label: 'Diproses', className: 'bg-[#FBBF24]/10 text-[#FBBF24] border-[#FBBF24]/25', Icon: Loader2 };
}

export default function DashboardPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [firstName, setFirstName] = useState<string>('kreator');
  const [credits, setCredits] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteProject = async (projectId: string, title?: string) => {
    if (!confirm(`Hapus permanen proyek "${title || 'Proyek tanpa judul'}" beserta klip dan file upload-nya?`)) return;
    setDeletingId(projectId);
    try {
      const res = await apiFetch(`/api/projects/${projectId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || 'Gagal menghapus proyek');
        return;
      }
      setProjects(prev => prev.filter(p => p.id !== projectId));
    } catch {
      alert('Gagal menghapus proyek');
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    const user = getStoredUser();
    const first = user?.name?.trim().split(/\s+/)[0];
    if (first) setFirstName(first);

    if (!user || !user.id) {
      setProjects([]);
      setLoading(false);
      return;
    }

    apiFetch('/api/projects')
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        if (Array.isArray(data)) setProjects(data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));

    apiFetch('/api/payment/subscription')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.subscription) setCredits(data.subscription.credits);
      })
      .catch(console.error);
  }, []);

  // Klip siap = klip yang sudah selesai dirender (bukan semua klip di proyek READY)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const readyClips = projects.reduce((sum: number, p: any) => sum + (Array.isArray(p.clips) ? p.clips.filter((c: any) => c.renderStatus === 'READY').length : 0), 0);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const processingProjects = projects.filter((p: any) => p.status && !['READY', 'FAILED', 'CANCELLED'].includes(p.status)).length;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filteredProjects = projects.filter((p: any) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (p.title && p.title.toLowerCase().includes(term)) || (p.sourceUrl && p.sourceUrl.toLowerCase().includes(term));
  });

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#EA4C89]" />
      </div>
    );
  }

  const kpis = [
    { label: 'Total Proyek', value: projects.length, accent: '#EA4C89', Icon: Folder },
    { label: 'Klip Siap', value: readyClips, accent: '#6EE7B7', Icon: Clapperboard },
    { label: 'Sedang Diproses', value: processingProjects, accent: '#FBBF24', Icon: Loader2 },
    { label: 'Kredit Tersisa', value: credits === null ? '—' : credits, accent: '#7C3AED', Icon: Coins },
  ];

  return (
    <div className="space-y-6">
      {/* Topbar: sapaan + search + aksi */}
      <div className="flex flex-col gap-5 border-b border-[#26242F] pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1
            className="text-2xl font-extrabold tracking-tight text-[#F5F3EF] sm:text-3xl"
            style={{ fontFamily: 'var(--font-space-grotesk), system-ui, sans-serif' }}
          >
            Halo, {firstName} 👋
          </h1>
          <p className="mt-1 text-sm text-[#9A96A8]">Kelola semua proyek klip kamu di satu tempat.</p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A96A8]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari proyek..."
              aria-label="Cari proyek"
              className="w-full rounded-full border border-[#26242F] bg-[#14131D] py-2.5 pl-10 pr-9 text-sm text-[#F5F3EF] placeholder-[#6E6D7A] transition-colors focus:border-[#EA4C89] focus:outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#9A96A8] transition-colors hover:text-[#F5F3EF]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <Link
            href="/dashboard/new"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Proyek Baru
          </Link>
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, accent, Icon }) => (
          <div key={label} className="relative overflow-hidden rounded-2xl border border-[#26242F] bg-[#14131D] p-5">
            <div className="absolute inset-x-0 top-0 h-[2px]" style={{ backgroundColor: accent }} />
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#9A96A8]">{label}</p>
                <p
                  className="mt-2 text-3xl font-extrabold leading-none text-[#F5F3EF]"
                  style={{ fontFamily: 'var(--font-space-grotesk), system-ui, sans-serif' }}
                >
                  {value}
                </p>
              </div>
              <Icon className="h-5 w-5 shrink-0" style={{ color: accent }} />
            </div>
          </div>
        ))}
      </div>

      {/* Daftar proyek */}
      <section className="overflow-hidden rounded-2xl border border-[#26242F] bg-[#12111A]">
        <div className="flex items-center justify-between gap-3 border-b border-[#26242F] px-4 py-4 sm:px-5">
          <h2 className="text-base font-bold text-[#F5F3EF]">Proyek Terbaru</h2>
          <Link
            href="/dashboard/library"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA4C89] transition-colors hover:text-[#F472B6] sm:text-sm"
          >
            Lihat semua <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {filteredProjects.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#26242F] bg-[#14131D] text-[#EA4C89]">
              <Video className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-[#F5F3EF]">
              {projects.length === 0 ? 'Belum Ada Proyek' : 'Proyek Tidak Ditemukan'}
            </h3>
            <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#9A96A8]">
              {projects.length === 0
                ? 'Mulai dengan menempelkan link video YouTube, AI akan mengekstrak klip viral pertama kamu.'
                : `Tidak ada proyek yang cocok dengan "${searchTerm}". Coba kata kunci lain.`}
            </p>
            {projects.length === 0 ? (
              <Link
                href="/dashboard/new"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                Buat Proyek Pertama
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="mt-5 text-sm font-semibold text-[#EA4C89] hover:text-[#F472B6]"
              >
                Hapus pencarian
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-[#26242F]">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {filteredProjects.map((project: any, index: number) => {
              const status = statusMeta(project.status);
              return (
                <li key={project.id} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03] sm:gap-4 sm:px-5">
                  <Link
                    href={`/dashboard/project/${project.id}`}
                    aria-label={`Buka proyek ${project.title || 'tanpa judul'}`}
                    className={`relative flex h-14 w-[104px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#26242F] ${THUMB_GRADIENTS[index % THUMB_GRADIENTS.length]}`}
                  >
                    <Video className="h-5 w-5 text-white/60" />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/dashboard/project/${project.id}`}
                      className="block truncate text-sm font-semibold text-[#F5F3EF] transition-colors group-hover:text-[#EA4C89]"
                    >
                      {project.title || 'Proyek tanpa judul'}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-[#9A96A8]" title={sourceLabel(project)}>
                      {sourceLabel(project)}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2 sm:hidden">
                      <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${status.className}`}>
                        <status.Icon className={`h-2.5 w-2.5 ${status.label === 'Diproses' ? 'animate-spin' : ''}`} />
                        {status.label}
                      </span>
                      <time suppressHydrationWarning dateTime={project.createdAt} className="text-[10px] text-[#9A96A8]">
                        {formatDate(project.createdAt)}
                      </time>
                    </div>
                  </div>

                  <span className={`hidden shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide sm:inline-flex ${status.className}`}>
                    <status.Icon className={`h-3 w-3 ${status.label === 'Diproses' ? 'animate-spin' : ''}`} />
                    <span>{status.label}</span>
                  </span>

                  <time
                    suppressHydrationWarning
                    dateTime={project.createdAt}
                    className="hidden w-28 shrink-0 text-right text-xs text-[#9A96A8] sm:block"
                  >
                    {formatDate(project.createdAt)}
                  </time>

                  <button
                    type="button"
                    onClick={() => handleDeleteProject(project.id, project.title)}
                    disabled={deletingId === project.id || !['READY', 'FAILED', 'CANCELLED', 'DRAFT', 'QUEUED'].includes(project.status)}
                    aria-label={`Hapus proyek ${project.title || 'tanpa judul'}`}
                    title="Hapus proyek"
                    className="shrink-0 rounded-lg p-2 text-[#9A96A8] transition-colors hover:bg-[#F87171]/10 hover:text-[#F87171] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    {deletingId === project.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
