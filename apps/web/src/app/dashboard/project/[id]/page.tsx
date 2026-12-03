"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Loader2,
  AlertCircle,
  Video,
  Download,
  Play,
  Mic,
  ChevronLeft,
  Plus,
  Sparkles,
  Type,
  LayoutTemplate,
  Palette,
  Save,
  Scissors,
} from "lucide-react";
import { PreviewVideo } from "@/components/PreviewVideo";
import { TimelineSlider } from "@/components/TimelineSlider";
import { InteractiveWordEditor } from "@/components/InteractiveWordEditor";
import { CAPTION_PRESETS, CaptionPreset, getDefaultPreset, Word } from "@clipforge/shared";
import { getApiUrl, apiFetch } from "@/lib/api";

type SettingsTab = "subtitle" | "hook" | "framing" | "warna";

const TABS: { id: SettingsTab; label: string; Icon: typeof Type }[] = [
  { id: "subtitle", label: "Subtitle", Icon: Type },
  { id: "hook", label: "Hook", Icon: Sparkles },
  { id: "framing", label: "Framing", Icon: LayoutTemplate },
  { id: "warna", label: "Warna", Icon: Palette },
];

const ACCENT_SWATCHES = ["#F5F3EF", "#EA4C89", "#6EE7B7", "#FBBF24", "#7C3AED", "#22D3EE"];

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function extractYouTubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1).split('/')[0] || null;
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return v;
      const m = u.pathname.match(/\/(shorts|embed|live)\/([^/?]+)/);
      if (m) return m[2];
    }
  } catch {}
  return null;
}

function ColorField({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string;
  value: string;
  fallback: string;
  onChange: (value: string) => void;
}) {
  const swatch = /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  return (
    <div>
      <label className="mb-1.5 block text-[11px] font-semibold text-[#9A96A8]">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={swatch}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`Pilih ${label}`}
          className="h-9 w-11 shrink-0"
        />
        <input
          type="text"
          value={value || fallback}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`Nilai ${label}`}
          className="min-w-0 flex-1 rounded-lg border border-[#26242F] bg-[#0F0E16] px-2.5 py-1.5 font-mono text-xs uppercase text-[#F5F3EF] focus:border-[#EA4C89] focus:outline-none"
        />
      </div>
    </div>
  );
}

export default function ProjectPage() {
  const params = useParams();
  const id = params.id as string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [project, setProject] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [error, setError] = useState("");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editingClip, setEditingClip] = useState<any>(null);
  const [captionSettings, setCaptionSettings] = useState<CaptionPreset>(getDefaultPreset());
  const [previewWords, setPreviewWords] = useState<Word[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [renderLoadingId, setRenderLoadingId] = useState<string | null>(null);
  const [pollTrigger, setPollTrigger] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>("subtitle");

  useEffect(() => {
    setMounted(true);
    if (!id) return;

    // Fetch initial project data
    const fetchProgress = async () => {
      try {
        const res = await apiFetch(`/api/projects/${id}/progress`);
        if (res.ok) {
          const data = await res.json();
          setProject(data);

          if (data.status === 'READY' || data.status === 'FAILED') {
            // Check if any clips are still rendering
            const hasActiveClips = data.clips?.some((c: any) => c.renderStatus === 'QUEUED' || c.renderStatus === 'RENDERING');

            // Clear renderLoadingId if the loading clip is no longer rendering
            setRenderLoadingId(prev => {
              if (!prev) return null;
              const clip = data.clips?.find((c: any) => c.id === prev);
              if (!clip || (clip.renderStatus !== 'QUEUED' && clip.renderStatus !== 'RENDERING')) {
                return null;
              }
              return prev;
            });
            
            // Only stop polling if no clips are actively rendering
            if (!hasActiveClips) {
              return true;
            }
          }
        } else if (res.status === 404 || res.status === 403) {
          setError('Proyek tidak ditemukan atau sudah dihapus');
          return true;
        }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (e: any) {
        console.error('Failed to fetch project progress:', e);
      }
      return false;
    };

    let eventSource: EventSource | null = null;
    let pollInterval: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    const stopPolling = () => {
      if (pollInterval) {
        clearInterval(pollInterval);
        pollInterval = null;
      }
    };

    // SSE utama; polling 5 detik hanya fallback kalau SSE gagal.
    const startPolling = () => {
      if (pollInterval) return;
      pollInterval = setInterval(async () => {
        const isDone = await fetchProgress();
        if (isDone) stopPolling();
      }, 5000);
    };

    const openStream = () => {
      try {
        eventSource = new EventSource(getApiUrl(`/api/projects/${id}/stream`), { withCredentials: true });
        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            setProject(data);
            if (data.status === 'READY' || data.status === 'FAILED') {
              // Jangan tutup selama masih ada klip yang dirender.
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const hasActiveClips = data.clips?.some((c: any) => c.renderStatus === 'QUEUED' || c.renderStatus === 'RENDERING');
              if (!hasActiveClips) {
                stopPolling();
                eventSource?.close();
              }
            }
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          } catch (e) {}
        };
        eventSource.onerror = () => {
          eventSource?.close();
          eventSource = null;
          startPolling();
        };
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      } catch (e) {
        startPolling();
      }
    };

    fetchProgress().then((done) => {
      if (!done && !cancelled) openStream();
    });

    return () => {
      cancelled = true;
      stopPolling();
      if (eventSource) eventSource.close();
    };
  }, [id, pollTrigger]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleEditOpen = async (clip: any) => {
    setEditingClip({...clip});
    setPreviewWords([]);
    setActiveTab("subtitle");
    try {
      let settings = getDefaultPreset();
      if (clip.captionSettings) {
        settings = typeof clip.captionSettings === 'string' ? JSON.parse(clip.captionSettings) : clip.captionSettings;
      } else if (clip.captionPresetId) {
        const found = CAPTION_PRESETS.find(p => p.id === clip.captionPresetId);
        if (found) settings = found;
      }
      setCaptionSettings(settings);
      
      const res = await apiFetch(`/api/clips/${clip.id}/words`);
      if (res.ok) {
        const words = await res.json();
        setPreviewWords(words);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleEditSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editingClip) return;
    setIsSaving(true);
    try {
      const res = await apiFetch(`/api/clips/${editingClip.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editingClip.title,
          hook: editingClip.hook,
          startTime: editingClip.startTime,
          endTime: editingClip.endTime,
          caption: editingClip.caption,
          captionPresetId: captionSettings.id,
          captionSettings: captionSettings,
          subtitleOffset: captionSettings.subtitleOffset !== undefined ? captionSettings.subtitleOffset : 0.0,
          layoutMode: editingClip.layoutMode
        })
      });
      if (!res.ok) throw new Error("Failed to save");
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (err) {
      alert("Gagal menyimpan perubahan");
    } finally {
      // Re-fetch project to update clip status instantly
      try {
        const pRes = await apiFetch(`/api/projects/${id}/progress`);
        if (pRes.ok) {
          const data = await pRes.json();
          setProject(data);
          setPollTrigger(p => p + 1);
        }
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      } catch(e) {}
      
      setIsSaving(false);
    }
  };

  const handleRender = async (clipId: string) => {
    setRenderLoadingId(clipId);
    try {
      const res = await apiFetch(`/api/clips/${clipId}/render`, {
        method: 'POST'
      });
      if (!res.ok) throw new Error("Failed to trigger render");
      setProject((prev: any) => prev ? {
        ...prev,
        clips: prev.clips?.map((c: any) => c.id === clipId ? { ...c, renderStatus: 'QUEUED' } : c)
      } : prev);
      setPollTrigger(p => p + 1);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err) {
      alert("Gagal memicu render");
      setRenderLoadingId(null);
    }
  };

  // Pilih klip pertama otomatis agar panel settings & preview langsung terisi.
  const autoSelectedRef = useRef(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (autoSelectedRef.current) return;
    const first = project?.clips?.[0];
    if (first) {
      autoSelectedRef.current = true;
      void handleEditOpen(first);
    }
  }, [project]);

  if (!mounted) return <div className="flex min-h-screen items-center justify-center bg-[#07060B] p-12"><Loader2 className="h-8 w-8 animate-spin text-[#EA4C89]" /></div>;
  if (error) return <div className="m-6 rounded-2xl border border-[#F87171]/30 bg-[#F87171]/10 p-6 text-sm text-[#FCA5A5]">Error: {error}</div>;
  if (!project) return <div className="flex min-h-screen items-center justify-center bg-[#07060B] p-12"><Loader2 className="h-8 w-8 animate-spin text-[#EA4C89]" /></div>;

  const isCompleted = project.status === 'READY';
  const isFailed = project.status === 'FAILED';
  const clips: any[] = project.clips ?? []; // eslint-disable-line @typescript-eslint/no-explicit-any

  const stages = [
    { key: 'QUEUED', label: 'Menunggu Antrean' },
    { key: 'DOWNLOADING', label: 'Mengunduh Video' },
    { key: 'EXTRACTING_AUDIO', label: 'Ekstrak Audio' },
    { key: 'TRANSCRIBING', label: 'Transkripsi AI' },
    { key: 'ANALYZING', label: 'Analisis Momen Viral' },
    { key: 'GENERATING_CLIPS', label: 'Membuat Klip' },
    { key: 'COMPLETED', label: 'Selesai' }
  ];

  const rawStageIndex = stages.findIndex(s => s.key === project.currentStage);
  const currentStageIndex = rawStageIndex === -1 && !isCompleted && !isFailed ? 0 : rawStageIndex;
  const stagePercent = Math.max(0, Math.min(100, (Math.max(0, currentStageIndex) / (stages.length - 1)) * 100));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const currentClip = editingClip ? (clips.find((c: any) => c.id === editingClip.id) || editingClip) : null;
  const activeIndex = currentClip ? clips.findIndex((c) => c.id === currentClip.id) : -1;
  const presetName = CAPTION_PRESETS.find((p) => p.id === captionSettings.id)?.name || captionSettings.id;
  const isCurrentRendering = !!currentClip && (
    currentClip.renderStatus === 'QUEUED' ||
    currentClip.renderStatus === 'RENDERING' ||
    renderLoadingId === currentClip.id
  );
  const isCurrentReady = currentClip?.renderStatus === 'READY';

  const rawCaption = (currentClip?.caption || currentClip?.hook || '').trim();
  const captionWords = rawCaption ? rawCaption.split(/\s+/).filter(Boolean).slice(0, 8) : [];
  const captionSplit = Math.ceil(captionWords.length / 2);
  const captionLine1 = captionWords.slice(0, captionSplit).join(' ');
  const captionLine2 = captionWords.slice(captionSplit).join(' ');

  const rawFileKey = currentClip
    ? currentClip.renderedFileKey || `/renders/${encodeURIComponent((currentClip.title || 'clip').replace(/[^a-zA-Z0-9 ]/g, "").trim() || currentClip.id)}.mp4`
    : undefined;
  const downloadHref = rawFileKey
    ? (rawFileKey.startsWith('http') ? rawFileKey : getApiUrl(rawFileKey))
    : undefined;
  const downloadName = currentClip ? `${(currentClip.title || 'clip').replace(/[^a-zA-Z0-9_-]/g, '_')}.mp4` : 'clip.mp4';
  const ytEmbedId = extractYouTubeId(project?.sourceUrl);

  return (
    <div className="flex min-h-dvh flex-col bg-[#07060B] text-[#F5F3EF] md:h-dvh md:min-h-0 md:overflow-hidden">
      {/* Topbar editor 64px */}
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-[#26242F] bg-[#0F0E16] px-3 sm:gap-3 sm:px-4">
        <Link
          href="/dashboard"
          aria-label="Kembali ke dashboard"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#26242F] text-[#9A96A8] transition-colors hover:border-[#EA4C89]/50 hover:text-[#EA4C89]"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold text-[#F5F3EF] sm:text-base">
            {project.title || 'Editor Klip'}
          </h1>
          <p className="truncate text-[11px] text-[#9A96A8]">
            Klip {activeIndex >= 0 ? activeIndex + 1 : 0} dari {clips.length} · {presetName}
          </p>
        </div>

        <a
          href="#editor-preview"
          aria-label="Lihat preview klip"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#26242F] text-xs font-semibold text-[#F5F3EF] transition-colors hover:border-[#EA4C89]/50 hover:text-[#EA4C89] sm:h-auto sm:w-auto sm:px-3.5 sm:py-2"
        >
          <Play className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Preview</span>
        </a>

        {isCurrentReady && (
          <a
            href={downloadHref}
            download={downloadName}
            target="_blank"
            rel="noreferrer"
            aria-label="Unduh klip"
            className="hidden shrink-0 items-center gap-1.5 rounded-full border border-[#6EE7B7]/30 bg-[#6EE7B7]/10 px-3.5 py-2 text-xs font-semibold text-[#6EE7B7] transition-colors hover:bg-[#6EE7B7]/20 sm:inline-flex"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh
          </a>
        )}

        <button
          type="button"
          onClick={() => currentClip && handleRender(currentClip.id)}
          disabled={!currentClip || isCurrentRendering}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-3.5 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:text-sm"
        >
          {isCurrentRendering ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span className="hidden sm:inline">
            {isCurrentRendering ? 'Merender...' : isCurrentReady ? 'Render Ulang' : 'Render Klip'}
          </span>
          <span className="sr-only sm:hidden">Render klip</span>
        </button>
      </header>

      {/* Progress tahap proses */}
      {!isCompleted && (
        <div className="flex shrink-0 items-center gap-3 border-b border-[#26242F] bg-[#12111A] px-4 py-2 text-xs">
          {isFailed ? <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#F87171]" /> : <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#EA4C89]" />}
          <span className={isFailed ? 'text-[#F87171]' : 'text-[#9A96A8]'}>
            {isFailed ? 'Proses gagal' : stages[currentStageIndex]?.label || 'Memproses'}
          </span>
          <div className="ml-auto h-1 w-28 overflow-hidden rounded-full bg-[#26242F] sm:w-40">
            <div className="h-full rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] transition-[width] duration-700" style={{ width: `${isFailed ? 100 : stagePercent}%` }} />
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Kiri: ClipList 232px */}
        <aside className="order-2 flex w-full shrink-0 flex-col border-y border-[#26242F] bg-[#0F0E16] md:order-1 md:h-full md:w-[232px] md:border-y-0 md:border-r">
          <div className="hidden items-center justify-between border-b border-[#26242F] px-4 py-3 md:flex">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9A96A8]">Daftar Klip</span>
            <span className="text-[11px] text-[#9A96A8]">{clips.length}</span>
          </div>

          <div className="flex gap-3 overflow-x-auto p-3 md:min-h-0 md:flex-1 md:flex-col md:overflow-y-auto">
            {clips.map((clip) => {
              const selected = clip.id === currentClip?.id;
              const rendering = clip.renderStatus === 'QUEUED' || clip.renderStatus === 'RENDERING';
              const ready = clip.renderStatus === 'READY';
              return (
                <button
                  key={clip.id}
                  type="button"
                  onClick={() => handleEditOpen(clip)}
                  aria-pressed={selected}
                  aria-label={`Pilih klip ${clip.title || 'tanpa judul'}`}
                  className={`w-[200px] shrink-0 rounded-xl border p-2 text-left transition-colors md:w-full ${
                    selected
                      ? 'border-[#EA4C89] bg-[#14131D]'
                      : 'border-[#26242F] bg-[#12111A] hover:border-[#EA4C89]/50'
                  }`}
                >
                  <div className="relative aspect-video overflow-hidden rounded-lg bg-[radial-gradient(circle_at_30%_20%,rgba(234,76,137,0.45),transparent_60%),linear-gradient(135deg,#241533,#0B0A11)]">
                    <Video className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 text-white/40" />
                    <span className="absolute right-1.5 top-1.5 rounded-md bg-[#6EE7B7]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#6EE7B7]">
                      {clip.viralScore ?? 0}
                    </span>
                    {rendering && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/50">
                        <Loader2 className="h-4 w-4 animate-spin text-[#FBBF24]" />
                      </span>
                    )}
                  </div>
                  <p className="mt-2 truncate text-xs font-semibold text-[#F5F3EF]">{clip.title || 'Klip tanpa judul'}</p>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[#9A96A8]">
                    <span className="font-mono">{formatTime(clip.startTime)}–{formatTime(clip.endTime)}</span>
                    <span className={ready ? 'text-[#6EE7B7]' : rendering ? 'text-[#FBBF24]' : ''}>
                      {ready ? 'Siap' : rendering ? 'Render' : 'Antre'}
                    </span>
                  </div>
                </button>
              );
            })}

            <Link
              href="/dashboard/new"
              className="flex w-[200px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#26242F] px-3 py-3 text-xs font-semibold text-[#9A96A8] transition-colors hover:border-[#EA4C89]/50 hover:text-[#EA4C89] md:w-full"
            >
              <Plus className="h-4 w-4" />
              Klip baru
            </Link>
          </div>
        </aside>

        {/* Tengah: Preview */}
        <section id="editor-preview" className="order-1 flex min-w-0 flex-1 flex-col bg-[#07060B] md:order-2 md:h-full">
          <div className="flex shrink-0 items-center justify-between border-b border-[#26242F] px-4 py-2.5 text-[11px] text-[#9A96A8]">
            <span className="font-mono">9:16 · 1080×1920 · 30fps</span>
            <span className="max-w-[45%] truncate">{presetName}</span>
          </div>

          {isFailed && (
            <div className="mx-4 mt-4 rounded-xl border border-[#F87171]/30 bg-[#F87171]/10 p-3 text-xs text-[#FCA5A5]">
              <strong className="font-semibold">Proses gagal:</strong> {project.errorMessage || project.error || 'Terjadi kesalahan tidak dikenal.'}
            </div>
          )}
          {project.errorMessage && !isFailed && (
            <div className="mx-4 mt-4 rounded-xl border border-[#FBBF24]/30 bg-[#FBBF24]/10 p-3 text-xs text-[#FBBF24]">
              <strong className="font-semibold">Peringatan AI:</strong> {project.errorMessage}
            </div>
          )}

          <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4 md:p-6">
            {currentClip && isCurrentReady && downloadHref ? (
              <div className="relative w-full max-w-[340px]">
                <PreviewVideo
                  videoSrc={downloadHref}
                  previewWords={previewWords}
                  captionSettings={captionSettings}
                  startTime={currentClip.startTime}
                  endTime={currentClip.endTime}
                  clipRelative
                />
              </div>
            ) : currentClip && ytEmbedId ? (
              <div className="relative w-full max-w-[340px]">
                <div className="relative aspect-[9/16] w-full overflow-hidden rounded-xl border border-[var(--db-line)] bg-black">
                  <iframe
                    title={currentClip.title || 'Preview YouTube'}
                    src={`https://www.youtube-nocookie.com/embed/${ytEmbedId}?start=${Math.max(0, Math.floor(currentClip.startTime))}&end=${Math.ceil(currentClip.endTime)}&rel=0`}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                  {rawCaption && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-[16%] flex flex-col items-center gap-1.5 px-4 text-center">
                      <span className="max-w-full rounded-md bg-black/70 px-2.5 py-1 text-lg font-black leading-tight text-white">
                        {captionLine1}
                      </span>
                      {captionLine2 && (
                        <span className="max-w-full text-lg font-black leading-tight text-[#EA4C89] [text-shadow:0_2px_10px_rgba(0,0,0,0.9)]">
                          {captionLine2}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex max-w-xs flex-col items-center gap-3 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#26242F] bg-[#12111A]">
                  {isFailed ? <AlertCircle className="h-6 w-6 text-[#F87171]" /> : <Loader2 className={`h-6 w-6 text-[#EA4C89] ${isCompleted ? '' : 'animate-spin'}`} />}
                </div>
                <p className="text-sm text-[#9A96A8]">
                  {isFailed
                    ? 'Proyek gagal diproses. Coba buat ulang proyek.'
                    : isCompleted
                      ? clips.length > 0
                        ? 'Klik "Render Klip" untuk memproses dan melihat preview video.'
                        : 'Proyek ini belum punya klip.'
                      : 'AI sedang menyiapkan klip untuk proyek ini...'}
                </p>
              </div>
            )}
          </div>

          {/* Control bar waktu */}
          <div className="flex shrink-0 items-center gap-3 border-t border-[#26242F] px-4 py-3">
            <Play className="h-4 w-4 shrink-0 text-[#EA4C89]" />
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#26242F]">
              <div className="h-full w-full rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] opacity-80" />
            </div>
            <span className="shrink-0 font-mono text-[11px] text-[#9A96A8]">
              {currentClip ? `${formatTime(currentClip.startTime)} / ${formatTime(currentClip.endTime)}` : '00:00 / 00:00'}
            </span>
          </div>
        </section>

        {/* Kanan: Settings */}
        <aside className="order-3 flex w-full shrink-0 flex-col border-t border-[#26242F] bg-[#12111A] md:h-full md:w-[420px] md:border-l md:border-t-0 xl:w-[500px]">
          <div role="tablist" aria-label="Pengaturan klip" className="grid shrink-0 grid-cols-4 gap-1 border-b border-[#26242F] p-2">
            {TABS.map(({ id: tabId, label, Icon }) => {
              const active = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`panel-${tabId}`}
                  id={`tab-${tabId}`}
                  onClick={() => setActiveTab(tabId)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors ${
                    active ? 'bg-[#EA4C89]/15 text-[#EA4C89]' : 'text-[#9A96A8] hover:bg-white/5 hover:text-[#F5F3EF]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id={`panel-${activeTab}`}
            aria-labelledby={`tab-${activeTab}`}
            className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4"
          >
            {!editingClip ? (
              <div className="flex h-48 flex-col items-center justify-center gap-2 text-center">
                <Scissors className="h-6 w-6 text-[#9A96A8]" />
                <p className="text-sm text-[#9A96A8]">Pilih klip di daftar untuk mulai mengedit.</p>
              </div>
            ) : activeTab === "subtitle" ? (
              <>
                <div>
                  <h3 className="mb-2.5 text-xs font-bold uppercase tracking-[0.14em] text-[#9A96A8]">Gaya Subtitle</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {CAPTION_PRESETS.filter((p) => p.enabled).slice(0, 8).map((preset) => {
                      const selected = captionSettings.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setCaptionSettings({ ...preset, fontWeight: 900 })}
                          aria-pressed={selected}
                          className={`flex items-center gap-2 rounded-xl border p-2.5 text-left text-[11px] font-semibold leading-tight transition-colors ${
                            selected
                              ? 'border-[#EA4C89] bg-[#EA4C89]/10 text-[#F5F3EF]'
                              : 'border-[#26242F] bg-[#0F0E16] text-[#9A96A8] hover:border-[#EA4C89]/50 hover:text-[#F5F3EF]'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: preset.activeWordColor }}
                          />
                          <span className="line-clamp-2">{preset.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-4 rounded-xl border border-[#26242F] bg-[#0F0E16] p-3">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <label htmlFor="font-size" className="font-semibold text-[#9A96A8]">Ukuran Font</label>
                      <span className="font-mono text-[#F5F3EF]">{captionSettings.fontSize || 60}px</span>
                    </div>
                    <input
                      id="font-size"
                      type="range"
                      min={30}
                      max={110}
                      value={captionSettings.fontSize || 60}
                      onChange={(e) => setCaptionSettings({ ...captionSettings, fontSize: Number(e.target.value) })}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <span className="mb-1.5 block text-[11px] font-semibold text-[#9A96A8]">Posisi</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["top", "center", "bottom"] as const).map((position) => (
                        <button
                          key={position}
                          type="button"
                          onClick={() => setCaptionSettings({ ...captionSettings, position })}
                          aria-pressed={captionSettings.position === position}
                          className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold capitalize transition-colors ${
                            captionSettings.position === position
                              ? 'border-[#EA4C89] bg-[#EA4C89]/15 text-[#EA4C89]'
                              : 'border-[#26242F] text-[#9A96A8] hover:text-[#F5F3EF]'
                          }`}
                        >
                          {position === 'top' ? 'Atas' : position === 'center' ? 'Tengah' : 'Bawah'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <label htmlFor="stroke-width" className="font-semibold text-[#9A96A8]">Ketebalan Outline</label>
                      <span className="font-mono text-[#F5F3EF]">{captionSettings.strokeWidth || 0}px</span>
                    </div>
                    <input
                      id="stroke-width"
                      type="range"
                      min={0}
                      max={14}
                      value={captionSettings.strokeWidth || 0}
                      onChange={(e) => setCaptionSettings({ ...captionSettings, strokeWidth: Number(e.target.value) })}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <span className="mb-1.5 block text-[11px] font-semibold text-[#9A96A8]">Warna Aksen</span>
                    <div className="flex flex-wrap gap-2">
                      {ACCENT_SWATCHES.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setCaptionSettings({ ...captionSettings, activeWordColor: color })}
                          aria-label={`Warna aksen ${color}`}
                          aria-pressed={captionSettings.activeWordColor?.toLowerCase() === color.toLowerCase()}
                          className={`h-6 w-6 rounded-full border border-white/20 transition-transform hover:scale-110 ${
                            captionSettings.activeWordColor?.toLowerCase() === color.toLowerCase() ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0F0E16]' : ''
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#7C3AED]/25 bg-[#7C3AED]/10 p-3 text-[11px] leading-relaxed text-[#C4B5FD]">
                  <strong className="font-semibold text-[#DDD6FE]">Tips:</strong> kata sorotan memakai warna aksen. Gunakan font besar dan outline tebal agar caption tetap terbaca di video terang.
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="caption-text" className="text-[11px] font-semibold text-[#9A96A8]">Teks Subtitle Lengkap</label>
                    <button
                      type="button"
                      disabled={isTranscribing}
                      onClick={async () => {
                        if (!editingClip) return;
                        setIsTranscribing(true);
                        try {
                          const res = await apiFetch(`/api/clips/${editingClip.id}/retranscribe`, { method: 'POST' });
                          if (!res.ok) {
                            const err = await res.json();
                            alert('Gagal transkripsi: ' + (err.error || 'Unknown error'));
                            return;
                          }
                          const data = await res.json();
                          setEditingClip({ ...editingClip, caption: data.caption });
                          if (Array.isArray(data.words)) setPreviewWords(data.words);
                          alert('Transkripsi Whisper berhasil. Caption diperbarui.');
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        } catch (e: any) {
                          alert('Error: ' + e.message);
                        } finally {
                          setIsTranscribing(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#26242F] px-2.5 py-1 text-[10px] font-bold text-[#F5F3EF] transition-colors hover:border-[#EA4C89]/50 hover:text-[#EA4C89] disabled:opacity-50"
                    >
                      {isTranscribing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Mic className="h-3 w-3" />}
                      {isTranscribing ? 'Mentranskripsi...' : 'Transkripsi Ulang'}
                    </button>
                  </div>
                  <textarea
                    id="caption-text"
                    value={editingClip.caption || ''}
                    onChange={(e) => setEditingClip({ ...editingClip, caption: e.target.value })}
                    rows={3}
                    className="w-full rounded-lg border border-[#26242F] bg-[#0F0E16] px-3 py-2 text-sm text-[#F5F3EF] focus:border-[#EA4C89] focus:outline-none"
                  />
                  <p className="mt-1 text-[10px] leading-relaxed text-[#9A96A8]">
                    Klik &quot;Transkripsi Ulang&quot; jika kata subtitle tidak sesuai ucapan. Whisper akan mengenali ulang ucapan asli dari audio video.
                  </p>
                </div>

                <InteractiveWordEditor
                  clipId={editingClip.id}
                  words={previewWords}
                  onWordsChange={(updatedWords) => {
                    setPreviewWords(updatedWords);
                    const newCaption = updatedWords.map((w) => w.text).join(' ');
                    setEditingClip({ ...editingClip, caption: newCaption });
                  }}
                />
              </>
            ) : activeTab === "hook" ? (
              <>
                <div>
                  <label htmlFor="clip-title" className="mb-1.5 block text-[11px] font-semibold text-[#9A96A8]">Judul Klip</label>
                  <input
                    id="clip-title"
                    type="text"
                    value={editingClip.title || ''}
                    onChange={(e) => setEditingClip({ ...editingClip, title: e.target.value })}
                    className="w-full rounded-lg border border-[#26242F] bg-[#0F0E16] px-3 py-2 text-sm text-[#F5F3EF] focus:border-[#EA4C89] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="clip-hook" className="mb-1.5 block text-[11px] font-semibold text-[#9A96A8]">Hook Pembuka</label>
                  <textarea
                    id="clip-hook"
                    rows={6}
                    value={editingClip.hook || ''}
                    onChange={(e) => setEditingClip({ ...editingClip, hook: e.target.value })}
                    className="w-full rounded-lg border border-[#26242F] bg-[#0F0E16] px-3 py-2 text-sm leading-relaxed text-[#F5F3EF] focus:border-[#EA4C89] focus:outline-none"
                  />
                  <p className="mt-1 text-[10px] text-[#9A96A8]">Hook tampil sebagai kalimat pembuka yang memancing penonton di 3 detik pertama.</p>
                </div>
                <div className="rounded-xl border border-[#26242F] bg-[#0F0E16] p-3 text-[11px] leading-relaxed text-[#9A96A8]">
                  Skor viral klip ini: <strong className="text-[#6EE7B7]">{currentClip?.viralScore ?? 0}</strong>. Pertahankan hook singkat dan emosional.
                </div>
              </>
            ) : activeTab === "framing" ? (
              <>
                <div>
                  <label htmlFor="layout-mode" className="mb-1.5 block text-[11px] font-semibold text-[#9A96A8]">Mode Layout</label>
                  <select
                    id="layout-mode"
                    value={editingClip.layoutMode || 'fit_blur'}
                    onChange={(e) => setEditingClip({ ...editingClip, layoutMode: e.target.value })}
                    className="w-full rounded-lg border border-[#26242F] bg-[#0F0E16] px-3 py-2 text-sm text-[#F5F3EF] focus:border-[#EA4C89] focus:outline-none"
                  >
                    <option value="fit_blur">Fit Penuh + Blur</option>
                    <option value="crop_blur">Crop 1:1 + Blur</option>
                    <option value="split">Split (Atas &amp; Bawah)</option>
                    <option value="gameplay">Gameplay (Game &amp; Wajah)</option>
                    <option value="face">Face (Fokus Wajah 9:16)</option>
                  </select>
                </div>

                <div>
                  <span className="mb-2 block text-[11px] font-semibold text-[#9A96A8]">Trim Klip (Timeline)</span>
                  <TimelineSlider
                    min={Math.max(0, (currentClip?.startTime ?? editingClip.startTime) - 60)}
                    max={(currentClip?.endTime ?? editingClip.endTime) + 60}
                    startTime={editingClip.startTime}
                    endTime={editingClip.endTime}
                    onChange={(start, end) => setEditingClip({ ...editingClip, startTime: start, endTime: end })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-[#26242F] bg-[#0F0E16] p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-[#9A96A8]">Mulai</p>
                    <p className="mt-1 font-mono text-sm text-[#F5F3EF]">{formatTime(editingClip.startTime)}</p>
                  </div>
                  <div className="rounded-lg border border-[#26242F] bg-[#0F0E16] p-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-[#9A96A8]">Selesai</p>
                    <p className="mt-1 font-mono text-sm text-[#F5F3EF]">{formatTime(editingClip.endTime)}</p>
                  </div>
                </div>

                <div>
                  <label htmlFor="subtitle-offset" className="mb-1.5 block text-[11px] font-semibold text-[#9A96A8]">Offset Subtitle (detik)</label>
                  <input
                    id="subtitle-offset"
                    type="number"
                    step="0.05"
                    min="-2"
                    max="2"
                    value={captionSettings.subtitleOffset !== undefined ? captionSettings.subtitleOffset : 0.0}
                    onChange={(e) => setCaptionSettings({ ...captionSettings, subtitleOffset: parseFloat(e.target.value) })}
                    className="w-full rounded-lg border border-[#26242F] bg-[#0F0E16] px-3 py-2 text-sm text-[#F5F3EF] focus:border-[#EA4C89] focus:outline-none"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
                  <ColorField
                    label="Warna Kata Sorotan"
                    value={captionSettings.activeWordColor}
                    fallback="#FFE600"
                    onChange={(value) => setCaptionSettings({ ...captionSettings, activeWordColor: value, fontWeight: 900 })}
                  />
                  <ColorField
                    label="Warna Teks Utama"
                    value={captionSettings.textColor}
                    fallback="#FFFFFF"
                    onChange={(value) => setCaptionSettings({ ...captionSettings, textColor: value, fontWeight: 900 })}
                  />
                  <ColorField
                    label="Warna Garis Tepi (Stroke)"
                    value={captionSettings.strokeColor}
                    fallback="#000000"
                    onChange={(value) => setCaptionSettings({ ...captionSettings, strokeColor: value, fontWeight: 900 })}
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-[11px] font-semibold text-[#9A96A8]">Palet Cepat</span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { name: 'Hormozi', active: '#FFE600', text: '#FFFFFF', stroke: '#000000' },
                      { name: 'Cyan Neon', active: '#00E5FF', text: '#FFFFFF', stroke: '#000000' },
                      { name: 'Magenta', active: '#FF007F', text: '#FFFFFF', stroke: '#000000' },
                      { name: 'Hijau Lemon', active: '#00FF66', text: '#FFFFFF', stroke: '#000000' },
                      { name: 'Oranye Api', active: '#FF6B00', text: '#FFFFFF', stroke: '#000000' },
                    ].map((palette) => (
                      <button
                        key={palette.name}
                        type="button"
                        onClick={() => setCaptionSettings({
                          ...captionSettings,
                          activeWordColor: palette.active,
                          textColor: palette.text,
                          strokeColor: palette.stroke,
                          fontWeight: 900,
                        })}
                        className="flex items-center gap-1.5 rounded-lg border border-[#26242F] bg-[#0F0E16] px-2.5 py-1.5 text-[11px] font-semibold text-[#F5F3EF] transition-colors hover:border-[#EA4C89]/50"
                      >
                        <span className="h-3 w-3 shrink-0 rounded-full border border-white/20" style={{ backgroundColor: palette.active }} />
                        {palette.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 rounded-xl border border-[#26242F] bg-[#0F0E16] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#9A96A8]">Kotak Latar Caption</span>
                    <button
                      type="button"
                      onClick={() => setCaptionSettings({
                        ...captionSettings,
                        backgroundColor: captionSettings.backgroundColor === 'transparent' || !captionSettings.backgroundColor ? 'rgba(0,0,0,0.75)' : 'transparent',
                        fontWeight: 900,
                      })}
                      aria-pressed={captionSettings.backgroundColor !== 'transparent' && !!captionSettings.backgroundColor}
                      className={`rounded-full px-3 py-1 text-[10px] font-bold transition-colors ${
                        captionSettings.backgroundColor !== 'transparent' && captionSettings.backgroundColor
                          ? 'bg-[#EA4C89]/15 text-[#EA4C89]'
                          : 'bg-white/5 text-[#9A96A8]'
                      }`}
                    >
                      {captionSettings.backgroundColor !== 'transparent' && captionSettings.backgroundColor ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </div>
                  <ColorField
                    label="Warna Latar Kotak"
                    value={captionSettings.backgroundColor || ''}
                    fallback="#000000"
                    onChange={(value) => setCaptionSettings({ ...captionSettings, backgroundColor: value, fontWeight: 900 })}
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2 border-t border-[#26242F] p-3">
            <button
              type="button"
              onClick={() => handleEditSave()}
              disabled={isSaving || !editingClip}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-4 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isSaving ? 'Menyimpan...' : 'Simpan Klip'}
            </button>
            {isCurrentReady && (
              <a
                href={downloadHref}
                download={downloadName}
                target="_blank"
                rel="noreferrer"
                aria-label="Unduh klip hasil render"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#6EE7B7]/30 bg-[#6EE7B7]/10 text-[#6EE7B7] transition-colors hover:bg-[#6EE7B7]/20 sm:hidden"
              >
                <Download className="h-4 w-4" />
              </a>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
