import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "./Reveal";
import { ClipForgeLogo } from "./Logo";

const columns = [
  {
    title: "Produk",
    links: [
      { label: "Fitur", href: "#fitur" },
      { label: "Cara Kerja", href: "#cara-kerja" },
      { label: "Gaya Subtitle", href: "#gaya-subtitle" },
      { label: "Harga", href: "#harga" },
    ],
  },
  {
    title: "Perusahaan",
    links: [
      { label: "Syarat Layanan", href: "/terms" },
      { label: "Kebijakan Privasi", href: "/privacy" },
    ],
  },
  {
    title: "Bantuan",
    links: [
      { label: "Pusat Bantuan", href: "/bantuan" },
      { label: "support@forgeai.web.id", href: "mailto:support@forgeai.web.id" },
    ],
  },
];

export default function CtaFooter() {
  return (
    <>
      <section className="relative px-5 pb-24 lg:px-8">
        <Reveal className="mx-auto max-w-6xl">
          <div className="relative overflow-hidden rounded-[32px] bg-[linear-gradient(100deg,#FF7AB6_0%,#EA4C89_38%,#8B5CF6_100%)] px-6 py-16 text-center sm:px-12 sm:py-20">
            <div aria-hidden="true" className="cf-noise pointer-events-none absolute inset-0" />
            <div aria-hidden="true" className="pointer-events-none absolute -top-24 -left-16 h-64 w-64 rounded-full bg-white/30 blur-[90px]" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -bottom-24 h-72 w-72 rounded-full bg-[#07060B]/25 blur-[100px]" />

            <h2 className="relative mx-auto max-w-3xl text-3xl leading-tight font-extrabold tracking-[-0.03em] text-[#0B0710] sm:text-5xl">
              Video berikutnya bisa jadi 10 klip.
            </h2>
            <Link
              href="/login"
              className="group relative mt-8 inline-flex items-center gap-2 rounded-full bg-[#0B0710] px-7 py-3.5 text-sm font-bold text-[#F5F3EF] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#1A1030] sm:text-base"
            >
              Mulai Gratis Sekarang
              <ArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-[var(--db-line)] bg-[#07060B]">
        <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <Link href="/home" aria-label="ClipForge AI — beranda">
                <ClipForgeLogo tone="light" size="lg" />
              </Link>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-[var(--db-gray)]">
                Auto-clipping AI untuk kreator Indonesia. Ubah video panjang jadi
                klip siap posting.
              </p>
            </div>

            {columns.map((c) => (
              <div key={c.title}>
                <h3 className="text-xs font-bold tracking-[0.18em] text-[var(--ink)] uppercase">
                  {c.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {c.links.map((l) => (
                    <li key={l.label}>
                      <Link
                        href={l.href}
                        className="text-sm text-[var(--db-gray)] transition-colors hover:text-[#EA4C89]"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-12 border-t border-[var(--db-line)] pt-6 text-xs text-[var(--db-gray)]">
            © 2026 ClipForge AI
          </div>
        </div>
      </footer>
    </>
  );
}
