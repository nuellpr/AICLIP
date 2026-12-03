"use client";

import { useState } from "react";
import {
  Upload,
  Link as LinkIcon,
  Settings2,
  ArrowRight,
  Loader2,
  Sparkles,
  PlaySquare,
  Crop,
  SplitSquareVertical,
  Zap,
  ScanFace,
  FileVideo,
  X,
  CheckCircle2,
  ShieldCheck,
  Languages,
  Captions,
  Clapperboard,
  Ratio,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

const LAYOUT_OPTIONS = [
  {
    value: "auto",
    label: "Auto",
    description: "AI memilih layout paling cocok untuk tiap klip secara cerdas.",
    Icon: Sparkles,
    fast: false,
  },
  {
    value: "fit_blur",
    label: "Fit + Blur",
    description: "Seluruh frame terlihat, area kosong diisi latar blur estetik.",
    Icon: PlaySquare,
    fast: true,
  },
  {
    value: "crop_blur",
    label: "Crop + Blur",
    description: "Video dipotong di tengah, atas-bawah memakai latar blur.",
    Icon: Crop,
    fast: true,
  },
  {
    value: "split",
    label: "Split Screen",
    description: "Layar terbelah atas-bawah, cocok untuk wawancara atau podcast.",
    Icon: SplitSquareVertical,
    fast: false,
  },
  {
    value: "face",
    label: "Face Tracking",
    description: "Crop 9:16 mengikuti posisi wajah pembicara secara otomatis.",
    Icon: ScanFace,
    fast: false,
  },
];

const ASPECT_OPTIONS = [
  { value: "9:16", label: "9:16", hint: "Vertikal" },
  { value: "1:1", label: "1:1", hint: "Kotak" },
  { value: "4:5", label: "4:5", hint: "Feed" },
];

const DURATION_OPTIONS = [
  { value: "30-60", label: "30–60 dtk" },
  { value: "61-180", label: "61–180 dtk" },
];

const CLIP_COUNT_OPTIONS = [1, 2, 3];

function CompactSummary({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <dt className="shrink-0 text-[#9A96A8]">{label}</dt>
      <dd className="min-w-0 truncate text-right font-semibold text-[#F5F3EF]" title={value}>
        {value}
      </dd>
    </div>
  );
}

export default function NewProjectPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'url' | 'upload'>('url');
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rights, setRights] = useState(false);
  const [layoutMode, setLayoutMode] = useState("crop_blur");
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [clipCount, setClipCount] = useState(3);
  const [targetDuration, setTargetDuration] = useState("30-60");
  const [language, setLanguage] = useState("id");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAiModel, setSelectedAiModel] = useState("");
  const [dragging, setDragging] = useState(false);

  const handleSubmit = async () => {
    if (activeTab === 'url' && !url) {
      setError("Masukkan URL video terlebih dahulu");
      return;
    }
    if (activeTab === 'url' && !rights) {
      setError("Centang pernyataan hak/izin video terlebih dahulu");
      return;
    }
    if (activeTab === 'upload' && !file) {
      setError("Pilih file video terlebih dahulu");
      return;
    }

    setLoading(true);
    setError("");

    try {
      let body: any = {
        title: activeTab === 'url' ? "Proyek dari URL" : "Proyek dari File",
        sourceType: activeTab === 'url' ? "URL" : "UPLOAD",
        layoutMode: layoutMode,
        aspectRatio: aspectRatio,
        clipCount: clipCount,
        targetDuration: targetDuration,
        language: language,
        searchQuery: searchQuery,
        aiProvider: selectedAiModel ? selectedAiModel.split(':')[0] : null,
        aiModel: selectedAiModel ? selectedAiModel.split(':')[1] : null,
      };

      if (activeTab === 'upload') {
        const up = await apiFetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: file,
        });
        const upData = await up.json().catch(() => ({}));
        if (!up.ok) {
          throw new Error(upData.error || "Gagal mengunggah file");
        }
        body.sourceFileKey = upData.fileKey;
      } else {
        body.sourceUrl = url;
      }

      const res = await apiFetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Gagal membuat proyek");
      }

      router.push(`/dashboard/project/${data.projectId || data.id}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      setError(err.message || "Gagal membuat proyek");
      setLoading(false);
    }
  };

  const pickFile = (selected: File | null) => {
    if (!selected) return;
    if (selected.size > 500 * 1024 * 1024) {
      setError("Ukuran file maksimal 500MB");
      return;
    }
    setError("");
    setFile(selected);
  };

  const layoutLabel = LAYOUT_OPTIONS.find(option => option.value === layoutMode)?.label || layoutMode;
  const durationLabel = targetDuration === "61-180" ? "61–180 detik" : "30–60 detik";
  const languageLabel = language === "en" ? "English" : "Indonesia";
  const sourceValue = activeTab === 'url'
    ? (url ? url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") : "URL belum diisi")
    : (file ? file.name : "File belum dipilih");
  const modelLabel = selectedAiModel ? selectedAiModel.split(":")[1] : "Default server";

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      {/* Hero */}
      <div className="flex flex-col gap-3 border-b border-[#26242F] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#EA4C89]">Workspace / Proyek Baru</p>
          <h1
            className="mt-2 text-3xl font-extrabold tracking-tight text-[#F5F3EF] sm:text-4xl"
            style={{ fontFamily: 'var(--font-space-grotesk), system-ui, sans-serif' }}
          >
            Proyek Baru
          </h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#9A96A8]">
            Tempel tautan atau unggah video, lalu biarkan AI menemukan momen terbaik untuk klip viral kamu.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#7C3AED]/30 bg-[#7C3AED]/10 px-3 py-1.5 text-xs font-semibold text-[#C4B5FD]">
          <Sparkles className="h-3.5 w-3.5" />
          1 kredit per proyek
        </span>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-[#F87171]/30 bg-[#F87171]/10 px-4 py-3.5 text-sm font-medium text-[#FCA5A5]">
          <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-[#F87171]" />
          <div className="min-w-0">
            <span className="break-words">{error}</span>
            {error.toLowerCase().includes('verifikasi email') && (
              <button
                type="button"
                onClick={async () => {
                  const res = await apiFetch('/api/auth/resend-verification', { method: 'POST' });
                  setError(res.ok ? 'Link verifikasi sudah dikirim. Cek inbox dan spam.' : 'Gagal mengirim link verifikasi.');
                }}
                className="ml-2 font-bold underline underline-offset-2 hover:text-white"
              >
                Kirim ulang link
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {/* 1. Sumber */}
          <section className="overflow-hidden rounded-2xl border border-[#26242F] bg-[#12111A]">
            <div className="flex items-center justify-between gap-3 border-b border-[#26242F] px-4 py-4 sm:px-5">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#EA4C89] to-[#7C3AED] text-xs font-extrabold text-white">
                  1
                </span>
                <h2 className="text-base font-bold text-[#F5F3EF]">Pilih Sumber Video</h2>
              </div>
              <span className="rounded-full border border-[#EA4C89]/25 bg-[#EA4C89]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#F9A8D4]">
                Wajib
              </span>
            </div>

            <div className="space-y-5 p-4 sm:p-5">
              <div role="tablist" aria-label="Jenis sumber video" className="grid grid-cols-2 gap-1 rounded-xl border border-[#26242F] bg-[#0F0E16] p-1">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'url'}
                  onClick={() => setActiveTab('url')}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition-colors ${activeTab === 'url' ? 'bg-[#14131D] text-[#F5F3EF] shadow-[inset_0_0_0_1px_rgba(234,76,137,0.4)]' : 'text-[#9A96A8] hover:text-[#F5F3EF]'}`}
                >
                  <LinkIcon className="h-4 w-4" />
                  URL Video
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'upload'}
                  onClick={() => setActiveTab('upload')}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold transition-colors ${activeTab === 'upload' ? 'bg-[#14131D] text-[#F5F3EF] shadow-[inset_0_0_0_1px_rgba(234,76,137,0.4)]' : 'text-[#9A96A8] hover:text-[#F5F3EF]'}`}
                >
                  <Upload className="h-4 w-4" />
                  Unggah File
                </button>
              </div>

              {activeTab === 'url' ? (
                <div>
                  <label htmlFor="video-url" className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-[#9A96A8]">
                    URL Video YouTube / TikTok / Reels
                  </label>
                  <div className="relative">
                    <LinkIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6D7A]" />
                    <input
                      id="video-url"
                      type="text"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="cf-field pl-10"
                    />
                  </div>
                  <p className="mt-2 text-xs text-[#9A96A8]">
                    Pastikan video bisa diakses publik agar AI dapat memprosesnya.
                  </p>

                  <label htmlFor="rights" className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-[#26242F] bg-[#14131D] p-4 transition-colors hover:border-[#3A3747]">
                    <input
                      type="checkbox"
                      id="rights"
                      checked={rights}
                      onChange={(e) => setRights(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-[#3A3747] accent-[#EA4C89]"
                    />
                    <span className="text-xs leading-relaxed text-[#9A96A8]">
                      Saya menyatakan memiliki hak atau izin untuk memproses video ini.
                    </span>
                  </label>
                </div>
              ) : (
                <div>
                  {file ? (
                    <div className="flex items-center justify-between gap-4 rounded-xl border border-[#EA4C89]/35 bg-[#EA4C89]/[0.06] p-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#EA4C89]/25 bg-[#EA4C89]/10 text-[#F9A8D4]">
                          <FileVideo className="h-6 w-6" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#F5F3EF]">{file.name}</p>
                          <p className="mt-0.5 text-xs text-[#9A96A8]">
                            {(file.size / (1024 * 1024)).toFixed(1)} MB · siap diunggah
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFile(null)}
                        aria-label="Hapus file terpilih"
                        className="shrink-0 rounded-lg border border-[#26242F] bg-[#12111A] p-2 text-[#9A96A8] transition-colors hover:border-[#F87171]/40 hover:text-[#F87171]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <label
                      data-dragging={dragging}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragging(true);
                      }}
                      onDragLeave={(e) => {
                        e.preventDefault();
                        setDragging(false);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragging(false);
                        pickFile(e.dataTransfer.files?.[0] || null);
                      }}
                      className="cf-dropzone group flex cursor-pointer flex-col items-center justify-center rounded-xl px-5 py-10 text-center sm:py-12"
                    >
                      <input
                        type="file"
                        accept="video/mp4,video/quicktime,video/x-matroska,video/webm"
                        className="sr-only"
                        onChange={(e) => pickFile(e.target.files?.[0] || null)}
                      />
                      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#26242F] bg-[#14131D] text-[#9A96A8] transition-all duration-200 group-hover:scale-105 group-hover:border-[#EA4C89]/40 group-hover:text-[#EA4C89]">
                        <Upload className="h-6 w-6" />
                      </span>
                      <span className="text-base font-bold text-[#F5F3EF]">
                        {dragging ? 'Lepas video di sini' : 'Seret & lepas video ke sini'}
                      </span>
                      <span className="mt-1 text-xs text-[#9A96A8]">
                        atau <span className="font-semibold text-[#EA4C89]">klik untuk memilih file</span> dari komputer
                      </span>
                      <span className="mt-4 rounded-full border border-[#26242F] bg-[#14131D] px-3 py-1 text-[10px] font-medium text-[#9A96A8]">
                        MP4, MOV, MKV, WebM · Maks. 500MB
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 2. Layout */}
          <section className="overflow-hidden rounded-2xl border border-[#26242F] bg-[#12111A]">
            <div className="flex items-center justify-between gap-3 border-b border-[#26242F] px-4 py-4 sm:px-5">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#26242F] bg-[#14131D] text-xs font-extrabold text-[#C4B5FD]">
                  2
                </span>
                <h2 className="text-base font-bold text-[#F5F3EF]">Mode Layout</h2>
              </div>
              <span className="hidden items-center gap-1.5 text-[11px] text-[#9A96A8] sm:flex">
                <Clapperboard className="h-3.5 w-3.5" />
                Bisa diubah per klip nanti
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 sm:p-5">
              {LAYOUT_OPTIONS.map(({ value, label, description, Icon, fast }) => {
                const selected = layoutMode === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setLayoutMode(value)}
                    aria-pressed={selected}
                    className={`relative flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? 'border-[#EA4C89]/60 bg-[#EA4C89]/[0.07]'
                        : 'border-[#26242F] bg-[#14131D] hover:border-[#3A3747] hover:bg-[#181722]'
                    }`}
                  >
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${selected ? 'border-[#EA4C89]/30 bg-[#EA4C89]/10 text-[#EA4C89]' : 'border-[#26242F] bg-[#0F0E16] text-[#9A96A8]'}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 pr-5">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#F5F3EF]">{label}</span>
                        {fast && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#6EE7B7]/25 bg-[#6EE7B7]/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#6EE7B7]">
                            <Zap className="h-2.5 w-2.5" /> 2x cepat
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-[#9A96A8]">{description}</span>
                    </span>
                    <span className={`absolute right-3 top-3 flex h-4 w-4 items-center justify-center rounded-full border ${selected ? 'border-[#EA4C89] bg-[#EA4C89] text-white' : 'border-[#3A3747]'}`}>
                      {selected && <CheckCircle2 className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Pengaturan AI */}
          <section className="overflow-hidden rounded-2xl border border-[#26242F] bg-[#12111A]">
            <div className="flex items-center justify-between gap-3 border-b border-[#26242F] px-4 py-4 sm:px-5">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#26242F] bg-[#14131D] text-xs font-extrabold text-[#C4B5FD]">
                  3
                </span>
                <h2 className="text-base font-bold text-[#F5F3EF]">Pengaturan AI</h2>
              </div>
              <span className="hidden items-center gap-1.5 text-[11px] text-[#9A96A8] sm:flex">
                <Settings2 className="h-3.5 w-3.5" />
                Opsional
              </span>
            </div>

            <div className="space-y-5 p-4 sm:p-5">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label htmlFor="language" className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#9A96A8]">
                    <Languages className="h-3.5 w-3.5" /> Bahasa Utama
                  </label>
                  <select
                    id="language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="cf-field cursor-pointer"
                  >
                    <option value="id">Indonesia</option>
                    <option value="en">English</option>
                  </select>
                </div>

                <div>
                  <span className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#9A96A8]">
                    <Ratio className="h-3.5 w-3.5" /> Rasio Aspek
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#26242F] bg-[#0F0E16] p-1">
                    {ASPECT_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setAspectRatio(option.value)}
                        aria-pressed={aspectRatio === option.value}
                        className={`rounded-lg px-2 py-2 text-center transition-colors ${aspectRatio === option.value ? 'bg-[#EA4C89] text-white' : 'text-[#9A96A8] hover:bg-white/5 hover:text-[#F5F3EF]'}`}
                      >
                        <span className="block text-xs font-extrabold">{option.label}</span>
                        <span className={`block text-[10px] ${aspectRatio === option.value ? 'text-white/80' : 'text-[#6E6D7A]'}`}>{option.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#9A96A8]">
                    <Captions className="h-3.5 w-3.5" /> Target Durasi Klip
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#26242F] bg-[#0F0E16] p-1">
                    {DURATION_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setTargetDuration(option.value)}
                        aria-pressed={targetDuration === option.value}
                        className={`rounded-lg px-2 py-2.5 text-xs font-bold transition-colors ${targetDuration === option.value ? 'bg-[#7C3AED] text-white' : 'text-[#9A96A8] hover:bg-white/5 hover:text-[#F5F3EF]'}`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#9A96A8]">
                    <Clapperboard className="h-3.5 w-3.5" /> Jumlah Klip
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#26242F] bg-[#0F0E16] p-1">
                    {CLIP_COUNT_OPTIONS.map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setClipCount(count)}
                        aria-pressed={clipCount === count}
                        className={`rounded-lg px-2 py-1.5 transition-colors ${clipCount === count ? 'bg-[#EA4C89]/15 text-[#F5F3EF] shadow-[inset_0_0_0_1px_rgba(234,76,137,0.45)]' : 'text-[#9A96A8] hover:bg-white/5 hover:text-[#F5F3EF]'}`}
                      >
                        <span className="block text-base font-extrabold leading-tight">{count}</span>
                        <span className="block text-[9px] font-semibold uppercase tracking-wide">klip</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="ai-model" className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#9A96A8]">
                    <Sparkles className="h-3.5 w-3.5 text-[#C4B5FD]" /> Model AI
                  </label>
                  <select
                    id="ai-model"
                    value={selectedAiModel}
                    onChange={(e) => setSelectedAiModel(e.target.value)}
                    className="cf-field cursor-pointer"
                  >
                    <option value="">Default Server (Sesuai Admin)</option>
                    <option value="google-gemini:gemini-1.5-flash">Gemini 1.5 Flash (Google - Sangat Cepat)</option>
                    <option value="google-gemini:gemini-1.5-pro">Gemini 1.5 Pro (Google - Paling Pintar)</option>
                    <option value="openai:gpt-4o">GPT-4o (OpenAI - Premium)</option>
                    <option value="openai:gpt-4o-mini">GPT-4o Mini (OpenAI - Cepat & Efisien)</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label htmlFor="moment-query" className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#9A96A8]">
                    <Sparkles className="h-3.5 w-3.5 text-[#EA4C89]" /> Pencarian Momen Alami
                    <span className="font-medium normal-case tracking-normal text-[#6E6D7A]">(opsional)</span>
                  </label>
                  <input
                    id="moment-query"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder='Contoh: "cari momen lucu saat bermain game"'
                    className="cf-field"
                  />
                  <p className="mt-2 text-xs leading-relaxed text-[#9A96A8]">
                    Biarkan kosong agar AI memilih momen terbaik secara umum.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Ringkasan + CTA */}
        <aside className="space-y-4 lg:sticky lg:top-6">
          <section className="rounded-2xl border border-[#26242F] bg-[#12111A] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#F5F3EF]">Ringkasan</h2>
              <Sparkles className="h-4 w-4 text-[#EA4C89]" />
            </div>
            <p className="mt-1 text-xs text-[#9A96A8]">Periksa pengaturan sebelum AI mulai bekerja.</p>

            <dl className="mt-4 space-y-3 border-t border-[#26242F] pt-4">
              <CompactSummary label="Sumber" value={sourceValue} />
              <CompactSummary label="Layout" value={layoutLabel} />
              <CompactSummary label="Rasio" value={aspectRatio} />
              <CompactSummary label="Durasi" value={durationLabel} />
              <CompactSummary label="Jumlah" value={`${clipCount} klip`} />
              <CompactSummary label="Bahasa" value={languageLabel} />
              <CompactSummary label="Model" value={modelLabel} />
            </dl>

            <div className="mt-5 border-t border-[#26242F] pt-5">
              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-5 py-3.5 text-sm font-extrabold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Memproses AI...</span>
                  </>
                ) : (
                  <>
                    <span>Mulai Proses</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
              <Link
                href="/dashboard"
                className="mt-2 flex w-full items-center justify-center rounded-full border border-[#26242F] px-5 py-3 text-sm font-semibold text-[#9A96A8] transition-colors hover:border-[#3A3747] hover:text-[#F5F3EF]"
              >
                Batal
              </Link>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-[#9A96A8]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#6EE7B7]" />
                1 kredit dipotong saat proyek diproses
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
