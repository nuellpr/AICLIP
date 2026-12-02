import type { ReactNode } from "react";
import { Reveal } from "./Reveal";

type StyleCard = {
  name: string;
  accent: string;
  sample: ReactNode;
};

const styles: StyleCard[] = [
  {
    name: "HORMOZI",
    accent: "#EA4C89",
    sample: (
      <div className="text-center text-xl leading-tight font-black tracking-tight text-[#F5F3EF] uppercase sm:text-2xl">
        <div>Bukan omong</div>
        <div>
          <span className="rounded bg-[#EA4C89] px-2 text-[#0B0710]">kosong</span>
        </div>
      </div>
    ),
  },
  {
    name: "KARAOKE",
    accent: "#FF7AB6",
    sample: (
      <div className="text-center text-xl font-extrabold tracking-tight text-white sm:text-2xl">
        <div className="text-white/70">klip ini</div>
        <div>
          <span className="rounded-full bg-[#FF7AB6]/20 px-3 py-0.5 text-[#FF7AB6] ring-1 ring-[#FF7AB6]/40">
            auto viral
          </span>
        </div>
      </div>
    ),
  },
  {
    name: "MR BEAST",
    accent: "#6EE7B7",
    sample: (
      <div className="text-center leading-[0.95] font-black tracking-tighter text-white uppercase sm:text-3xl">
        <div className="text-2xl sm:text-3xl">STOP SCROLL</div>
        <div className="text-2xl text-[#6EE7B7] sm:text-3xl">SEKARANG!</div>
      </div>
    ),
  },
  {
    name: "BOX HIGHLIGHT",
    accent: "#8B5CF6",
    sample: (
      <div className="text-center text-lg font-black tracking-tight text-white uppercase sm:text-xl">
        <div>
          <span className="bg-[#F5F3EF] px-2 py-0.5 text-[#0B0710]">INI YANG</span>
        </div>
        <div className="mt-1.5">
          <span className="bg-[#F5F3EF] px-2 py-0.5 text-[#0B0710]">DI TUNGGU</span>
        </div>
      </div>
    ),
  },
  {
    name: "WORD FOCUS",
    accent: "#FBBF24",
    sample: (
      <div className="text-center leading-tight font-extrabold text-white">
        <div className="text-xs tracking-[0.3em] text-white/50 uppercase">cuma satu</div>
        <div className="text-gradient mt-1 text-3xl font-black tracking-tighter uppercase sm:text-4xl">
          Kata
        </div>
      </div>
    ),
  },
  {
    name: "BILINGUAL",
    accent: "#38BDF8",
    sample: (
      <div className="text-center leading-snug font-bold text-white">
        <div className="text-lg sm:text-xl">Konten kamu, global.</div>
        <div className="mt-1 text-sm font-medium text-white/50 italic">
          Your content, worldwide.
        </div>
      </div>
    ),
  },
];

export default function SubtitleStyles() {
  return (
    <section id="gaya-subtitle" className="relative py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <Reveal className="mx-auto mb-14 max-w-3xl text-center">
          <div className="mb-4 text-xs font-bold tracking-[0.24em] text-[#EA4C89] uppercase">
            Gaya Subtitle
          </div>
          <h2 className="text-3xl font-extrabold tracking-[-0.03em] text-[var(--ink)] sm:text-5xl">
            Pilih vibe-nya.{" "}
            <span className="text-gradient">Teksnya tetap tajam.</span>
          </h2>
        </Reveal>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {styles.map((s, i) => (
            <Reveal key={s.name} delay={(i % 3) * 0.07}>
              <article className="cf-card group h-full p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <span
                    className="text-[11px] font-bold tracking-[0.22em]"
                    style={{ color: s.accent }}
                  >
                    {s.name}
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full opacity-60 transition-opacity duration-300 group-hover:opacity-100"
                    style={{ backgroundColor: s.accent }}
                  />
                </div>
                <div className="mt-4 grid min-h-[132px] place-items-center rounded-xl border border-[var(--db-line)] bg-[#0B0A11] px-4 py-6">
                  {s.sample}
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
