"use client";

import { useState, useEffect } from "react";
import { Download, Video, Loader2, Calendar, Trash2, CheckSquare, Square, CheckCircle2, Search, X, FolderKanban, Clock, Plus } from "lucide-react";
import Link from "next/link";
import { getApiUrl, apiFetch } from "@/lib/api";

import { getStoredUser } from "@/lib/auth";

function formatDuration(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = Math.floor(total % 60);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export default function LibraryPage() {
  const [mounted, setMounted] = useState(false);
  const [clips, setClips] = useState<{id:string,title:string,hook:string,createdAt:string,project?:{title:string},renderedFileKey?:string}[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState("all");
  const [durations, setDurations] = useState<Record<string, string>>({});

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const fetchClips = async () => {
    setIsLoading(true);
    try {
      const currentUser = getStoredUser();
      if (!currentUser || !currentUser.id) {
        setClips([]);
        return;
      }
      const res = await apiFetch('/api/clips/library');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setClips(data);
        }
      }
    } catch (_e) {
      console.error('Fetch error:', _e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setMounted(true);
    fetchClips();
  }, []);

  // Toggle single clip selection
  const toggleSelectClip = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const projectNames = Array.from(
    new Set(clips.map(clip => clip.project?.title).filter((title): title is string => Boolean(title)))
  );

  const normalizedQuery = query.trim().toLowerCase();
  const filteredClips = clips.filter((clip) => {
    if (projectFilter !== "all" && (clip.project?.title || "") !== projectFilter) return false;
    if (!normalizedQuery) return true;
    return [clip.title, clip.hook, clip.project?.title]
      .some(value => value?.toLowerCase().includes(normalizedQuery));
  });

  const isAllSelected = filteredClips.length > 0 && filteredClips.every(clip => selectedIds.includes(clip.id));

  // Toggle select all (mengikuti hasil filter yang sedang terlihat)
  const toggleSelectAll = () => {
    if (isAllSelected) {
      const visibleIds = new Set(filteredClips.map(clip => clip.id));
      setSelectedIds(prev => prev.filter(id => !visibleIds.has(id)));
    } else {
      setSelectedIds(prev => Array.from(new Set([...prev, ...filteredClips.map(clip => clip.id)])));
    }
  };

  // Delete single clip (permanent delete)
  const handleDelete = async (id: string) => {
    if (!confirm('Hapus permanen video klip ini? File akan dihapus dari server dan tidak dapat dikembalikan.')) return;

    try {
      const res = await apiFetch(`/api/clips/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setSelectedIds(prev => prev.filter(item => item !== id));
        showToast('Klip berhasil dihapus permanen!');
        fetchClips();
      }
    } catch (_e) {
      alert('Gagal menghapus klip');
    }
  };

  // Batch delete selected clips (permanent delete)
  const handleBatchDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Hapus permanen ${selectedIds.length} video klip terpilih? File akan dihapus dari server.`)) return;

    setIsDeleting(true);
    try {
      const res = await apiFetch('/api/clips/batch-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clipIds: selectedIds })
      });

      if (res.ok) {
        showToast(`${selectedIds.length} Klip berhasil dihapus permanen!`);
        setSelectedIds([]);
        fetchClips();
      } else {
        alert('Gagal menghapus beberapa klip');
      }
    } catch (_e) {
      alert('Terjadi kesalahan saat menghapus');
    } finally {
      setIsDeleting(false);
    }
  };

  if (!mounted || isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#EA4C89]" />
      </div>
    );
  }

  return (
    <div className="relative mx-auto max-w-6xl space-y-6 pb-10">
      {/* Toast Notification */}
      {toastMessage && (
        <div role="status" className="fixed bottom-4 left-4 right-4 z-50 flex items-center gap-2.5 rounded-xl border border-[#6EE7B7]/30 bg-[#10281F] px-4 py-3 text-sm font-semibold text-[#6EE7B7] shadow-[0_16px_40px_-16px_rgba(0,0,0,0.8)] sm:left-auto sm:right-6 sm:max-w-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span className="min-w-0">{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="border-b border-[#26242F] pb-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#EA4C89]">Workspace / Penyimpanan</p>
            <h1
              className="mt-2 text-3xl font-extrabold tracking-tight text-[#F5F3EF]"
              style={{ fontFamily: 'var(--font-space-grotesk), system-ui, sans-serif' }}
            >
              Penyimpanan Klip
            </h1>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#9A96A8]">
              Semua klip yang sudah dirender. Pilih beberapa klip untuk dihapus sekaligus.
            </p>
          </div>

          {clips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {filteredClips.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="inline-flex items-center gap-2 rounded-full border border-[#26242F] bg-[#14131D] px-4 py-2.5 text-xs font-semibold text-[#F5F3EF] transition-colors hover:border-[#EA4C89]/45 hover:text-[#EA4C89]"
                >
                  {isAllSelected ? <CheckSquare className="h-4 w-4 text-[#EA4C89]" /> : <Square className="h-4 w-4 text-[#9A96A8]" />}
                  {isAllSelected ? 'Batal Pilih Semua' : 'Pilih Semua'}
                </button>
              )}

              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleBatchDelete}
                  disabled={isDeleting}
                  className="inline-flex items-center gap-2 rounded-full border border-[#F87171]/30 bg-[#F87171]/10 px-4 py-2.5 text-xs font-bold text-[#F87171] transition-colors hover:bg-[#F87171]/20 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  Hapus Terpilih ({selectedIds.length})
                </button>
              )}

              <Link
                href="/dashboard/new"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                Proyek Baru
              </Link>
            </div>
          )}
        </div>

        {clips.length > 0 && (
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6D7A]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari judul, hook, atau proyek..."
                aria-label="Cari klip"
                className="cf-field pl-10 pr-10"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[#9A96A8] transition-colors hover:text-[#F5F3EF]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <FolderKanban className="hidden h-4 w-4 shrink-0 text-[#9A96A8] sm:block" />
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                aria-label="Filter berdasarkan proyek"
                className="cf-field w-full cursor-pointer sm:w-56"
              >
                <option value="all">Semua proyek</option>
                {projectNames.map(name => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
              <span className="shrink-0 rounded-full border border-[#26242F] bg-[#14131D] px-3 py-2 text-[11px] font-semibold text-[#9A96A8]">
                {filteredClips.length}/{clips.length}
              </span>
            </div>
          </div>
        )}
      </div>

      {clips.length === 0 ? (
        <div className="rounded-2xl border border-[#26242F] bg-[#12111A] px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#26242F] bg-[#14131D] text-[#EA4C89]">
            <Video className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#F5F3EF]">Belum ada klip</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-[#9A96A8]">
            Kamu belum merender klip apa pun. Buat proyek baru dan AI akan mengisi penyimpanan ini.
          </p>
          <Link
            href="/dashboard/new"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Buat Proyek
          </Link>
        </div>
      ) : filteredClips.length === 0 ? (
        <div className="rounded-2xl border border-[#26242F] bg-[#12111A] px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#26242F] bg-[#14131D] text-[#9A96A8]">
            <Search className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#F5F3EF]">Tidak ada klip yang cocok</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#9A96A8]">
            Coba kata kunci lain atau pilih proyek yang berbeda.
          </p>
          <button
            type="button"
            onClick={() => { setQuery(""); setProjectFilter("all"); }}
            className="mt-5 text-sm font-semibold text-[#EA4C89] transition-colors hover:text-[#F472B6]"
          >
            Reset filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredClips.map((clip) => {
            const isSelected = selectedIds.includes(clip.id);
            const safeTitle = clip.title.replace(/[^a-zA-Z0-9 ]/g, "").trim() || clip.id;
            const filename = `${safeTitle}.mp4`;
            const rawKey = clip.renderedFileKey || `/renders/${filename}`;
            const rawUrl = rawKey.startsWith('http') ? rawKey : getApiUrl(rawKey);
            const videoUrl = typeof window !== 'undefined' ? rawUrl.replace('localhost:3001', `${window.location.hostname}:3001`).replace('127.0.0.1:3001', `${window.location.hostname}:3001`) : rawUrl;
            const duration = durations[clip.id];

            return (
              <article
                key={clip.id}
                className={`group flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-[#12111A] transition-colors ${
                  isSelected ? 'border-[#EA4C89]/70 shadow-[0_16px_40px_-24px_rgba(234,76,137,0.6)]' : 'border-[#26242F] hover:border-[#3A3747]'
                }`}
              >
                <div className="relative aspect-[9/16] bg-black">
                  <video
                    src={videoUrl}
                    className="h-full w-full object-cover"
                    controls
                    preload="metadata"
                    onLoadedMetadata={(e) => {
                      const total = e.currentTarget.duration;
                      if (!Number.isFinite(total) || total <= 0) return;
                      const label = formatDuration(total);
                      setDurations(prev => (prev[clip.id] === label ? prev : { ...prev, [clip.id]: label }));
                    }}
                  />

                  <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/60 to-transparent" />

                  <span className="pointer-events-none absolute left-2.5 top-2.5 max-w-[65%] truncate rounded-md border border-white/15 bg-black/60 px-2 py-1 text-[10px] font-semibold text-[#F9A8D4] backdrop-blur-sm">
                    {clip.project?.title || "Video"}
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleSelectClip(clip.id)}
                    aria-label={isSelected ? "Batal pilih klip" : "Pilih klip"}
                    aria-pressed={isSelected}
                    className={`absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-lg border backdrop-blur-md transition-transform hover:scale-105 ${
                      isSelected ? 'border-[#EA4C89]/60 bg-[#EA4C89]/20 text-[#EA4C89]' : 'border-white/20 bg-black/60 text-white'
                    }`}
                  >
                    {isSelected ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                  </button>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <h2 className="line-clamp-2 text-sm font-bold leading-snug text-[#F5F3EF]">{clip.title}</h2>
                  <p className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-[#9A96A8]">&quot;{clip.hook}&quot;</p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#26242F] pt-3">
                    <div className="flex min-w-0 items-center gap-2 text-[11px] text-[#9A96A8]">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3 shrink-0" />
                        {new Date(clip.createdAt).toLocaleDateString('id-ID')}
                      </span>
                      {duration && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3 shrink-0" />
                          {duration}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#6EE7B7]/25 bg-[#6EE7B7]/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#6EE7B7]">
                      <CheckCircle2 className="h-2.5 w-2.5" /> Siap
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDelete(clip.id)}
                      aria-label={`Hapus ${clip.title}`}
                      title="Pindahkan ke Recycle Bin"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#26242F] bg-[#14131D] text-[#9A96A8] transition-colors hover:border-[#F87171]/40 hover:text-[#F87171]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <a
                      href={videoUrl}
                      download={filename}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
                    >
                      <Download className="h-3.5 w-3.5 shrink-0" />
                      Unduh
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
