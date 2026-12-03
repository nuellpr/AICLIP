import Link from "next/link";
import { Check } from "lucide-react";
import { Reveal } from "./Reveal";

const plans = [
  {
    name: "Free",
    price: "Rp0",
    period: "",
    highlight: false,
    badge: "",
    cta: "Mulai Gratis",
    benefits: [
      "2 kredit setelah verifikasi email",
      "Subtitle 13+ gaya animasi",
      "Render 9:16 / 1:1 / 4:5",
      "AI Golden Moment Finder",
    ],
  },
  {
    name: "Standar",
    price: "Rp30rb",
    period: "/paket",
    highlight: true,
    badge: "PALING LARIS",
    cta: "Pilih Standar",
    benefits: [
      "30 kredit proyek AI",
      "Semua gaya subtitle + AI hook",
      "Export 1080p HD tanpa watermark",
      "Auto-reframe & face tracking",
      "Batas durasi sumber 60 menit",
    ],
  },
  {
    name: "Pro",
    price: "Rp50rb",
    period: "/paket",
    highlight: false,
    badge: "",
    cta: "Pilih Pro",
    benefits: [
      "100 kredit proyek AI",
      "Semua fitur Standar",
      "Batas durasi sumber hingga 180 menit",
      "Export 1080p HD tanpa watermark",
      "Support prioritas",
    ],
  },
];

export default function Pricing() {
  return (
    <section id="harga" className="relative py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <Reveal className="mx-auto mb-14 max-w-3xl text-center">
          <div className="mb-4 text-xs font-bold tracking-[0.24em] text-[#EA4C89] uppercase">
            Harga
          </div>
          <h2 className="text-3xl font-extrabold tracking-[-0.03em] text-[var(--ink)] sm:text-5xl">
            Mulai gratis.{" "}
            <span className="text-gradient">Upgrade kalau butuh lebih.</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm text-[var(--db-gray)] sm:text-base">
            1 kredit = 1 proyek baru. Klip dan render ulang tidak memotong kredit.
          </p>
        </Reveal>

        <div className="grid items-stretch gap-5 md:grid-cols-3">
          {plans.map((p, i) => (
            <Reveal key={p.name} delay={i * 0.08} className="h-full">
              <article
                className={`relative flex h-full flex-col rounded-[26px] border bg-[var(--cf-card)] p-7 transition-all duration-300 hover:-translate-y-1 lg:p-8 ${
                  p.highlight
                    ? "border-[#EA4C89]/50 shadow-[0_30px_80px_-30px_rgba(234,76,137,0.55)]"
                    : "border-[var(--db-line)] hover:border-[#EA4C89]/35"
                }`}
              >
                {p.badge && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[linear-gradient(90deg,#FF7AB6,#8B5CF6)] px-3 py-1 text-[10px] font-black tracking-[0.14em] text-[#0B0710]">
                    {p.badge}
                  </span>
                )}

                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-lg font-bold text-[var(--ink)]">{p.name}</h3>
                </div>

                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold tracking-tight text-[var(--ink)] lg:text-5xl">
                    {p.price}
                  </span>
                  {p.period && <span className="text-sm text-[var(--db-gray)]">{p.period}</span>}
                </div>

                <ul className="mt-6 flex-1 space-y-3">
                  {p.benefits.map((b) => (
                    <li key={b} className="flex items-start gap-2.5 text-sm text-[var(--ink)]">
                      <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#6EE7B7]/15 text-[#6EE7B7]">
                        <Check size={11} strokeWidth={3} />
                      </span>
                      {b}
                    </li>
                  ))}
                </ul>

                <Link
                  href="/login"
                  className={`mt-8 block w-full rounded-full py-3.5 text-center text-sm font-bold transition-all duration-300 ${
                    p.highlight
                      ? "cf-btn-grad"
                      : "border border-[var(--db-line)] bg-white/[0.04] text-[var(--ink)] hover:border-[#EA4C89]/50 hover:bg-white/[0.08]"
                  }`}
                >
                  {p.cta}
                </Link>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
