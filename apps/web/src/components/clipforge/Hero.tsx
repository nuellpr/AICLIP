"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Play } from "lucide-react";

const chips = [
  { label: "Skor 92", className: "border-[#6EE7B7]/30 bg-[#6EE7B7]/10 text-[#6EE7B7]" },
  { label: "Hormozi Style", className: "border-[#EA4C89]/30 bg-[#EA4C89]/10 text-[#FF9BC2]" },
  { label: "Auto-Reframe 9:16", className: "border-[var(--db-line)] bg-white/5 text-[var(--db-gray)]" },
];

export default function Hero() {
  const reduce = false;

  return (
    <section className="relative overflow-hidden pt-32 pb-20 lg:pt-40 lg:pb-28">
      {/* glow radial pink di belakang hero */}
      <div aria-hidden="true" className="cf-hero-glow pointer-events-none absolute -top-40 left-1/2 h-[680px] w-[980px] -translate-x-1/2" />
      <div aria-hidden="true" className="pointer-events-none absolute top-1/3 -left-24 h-72 w-72 rounded-full bg-[#7C3AED]/15 blur-[120px]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#07060B] to-transparent" />

      <div className="relative mx-auto grid max-w-[1480px] items-center gap-16 px-5 lg:grid-cols-[7fr_5fr] lg:gap-12 lg:px-8">
        <div>
          <div className="cf-rise cf-d1 inline-flex items-center gap-2.5 rounded-full border border-[var(--db-line)] bg-white/[0.03] px-4 py-1.5 text-xs font-medium text-[var(--db-gray)]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#EA4C89] opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#EA4C89]" />
            </span>
            AI Auto-Clipping Gen-Z v2.0
          </div>

          <h1 className="cf-hero-title cf-rise cf-d2 mt-6 font-extrabold text-[var(--ink)]">
            Ubah Video Panjang
            <br />
            <span className="text-gradient">Jadi Puluhan Klip Viral</span>
          </h1>

          <p className="cf-rise cf-d3 mt-6 max-w-xl text-base leading-relaxed text-[var(--db-gray)] lg:text-lg">
            ClipForge AI memotong video YouTube, podcast, dan webinar jadi klip siap
            posting — lengkap dengan subtitle animasi, hook, dan auto-reframe.
          </p>

          <div className="cf-rise cf-d4 mt-9 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="cf-btn-grad group inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold sm:text-base"
            >
              Mulai Gratis — 2 Kredit
              <ArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <a
              href="#cara-kerja"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--db-line)] bg-white/[0.04] px-6 py-3.5 text-sm font-semibold text-[var(--ink)] transition-colors duration-300 hover:bg-white/[0.08] sm:text-base"
            >
              <Play size={15} className="fill-current" />
              Lihat Demo
            </a>
          </div>

          <p className="cf-rise cf-d5 mt-7 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--db-gray)] sm:text-sm">
            <span>Tanpa kartu kredit</span>
            <span aria-hidden="true" className="text-[#4B4757]">·</span>
            <span>Render 9:16 / 1:1 / 4:5</span>
            <span aria-hidden="true" className="text-[#4B4757]">·</span>
            <span>Subtitle 14 gaya</span>
          </p>
        </div>

        <div className="cf-rise cf-d3 relative mx-auto w-full max-w-[440px]">
          <motion.div
            animate={reduce ? undefined : { y: [0, -10, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            className="relative rounded-[28px] border border-[var(--db-line)] bg-[#12111A] p-3 shadow-[0_40px_90px_-30px_rgba(124,58,237,0.45)]"
          >
            <div className="relative aspect-[4/5] overflow-hidden rounded-[20px] bg-[linear-gradient(150deg,#3B1150_0%,#1A1030_45%,#0A0A14_100%)]">
              <div aria-hidden="true" className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-[#EA4C89]/30 blur-[70px]" />
              <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -left-10 h-52 w-52 rounded-full bg-[#7C3AED]/30 blur-[80px]" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.07]"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
                  backgroundSize: "32px 32px",
                }}
              />

              <div className="absolute inset-x-4 top-4 flex items-center justify-between text-[10px] font-semibold tracking-[0.18em] text-white/60 uppercase">
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#EA4C89]" />
                  Live preview
                </span>
                <span>9:16</span>
              </div>

              <div className="absolute inset-0 grid place-items-center">
                <button
                  type="button"
                  aria-label="Putar contoh klip"
                  className="group grid h-16 w-16 place-items-center rounded-full border border-white/20 bg-white/10 backdrop-blur-md transition-transform duration-300 hover:scale-105"
                >
                  <Play size={22} className="ml-1 fill-white text-white" />
                </button>
              </div>

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#07060B] via-[#07060B]/80 to-transparent p-4 pt-16">
                <p className="text-lg leading-snug font-extrabold text-white">
                  &ldquo;Ini yang bikin konten kamu{" "}
                  <span className="text-gradient">naik 10x</span>&rdquo;
                </p>
                <span className="mt-2 inline-flex rounded-md bg-[#EA4C89] px-2 py-0.5 text-[10px] font-black tracking-wider text-white uppercase">
                  Hormozi Style
                </span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {chips.map((c) => (
                <span
                  key={c.label}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${c.className}`}
                >
                  {c.label}
                </span>
              ))}
            </div>
          </motion.div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-4 -right-3 hidden rounded-2xl border border-[var(--db-line)] bg-[#14131D]/90 px-4 py-2.5 shadow-xl backdrop-blur sm:block"
          >
            <div className="text-[10px] text-[var(--db-gray)]">Render</div>
            <div className="text-sm font-extrabold text-[#6EE7B7]">1080p ✓</div>
          </div>
        </div>
      </div>
    </section>
  );
}
