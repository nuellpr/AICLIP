import { Reveal } from "./Reveal";

const features = [
  {
    n: "01",
    title: "AI Highlight Scoring",
    desc: "Skor 4 dimensi — hook 35%, emosi 25%, kejelasan 20%, loop 20% — jadi kamu tahu klip mana yang layak posting.",
    accent: "#EA4C89",
  },
  {
    n: "02",
    title: "14 Gaya Subtitle",
    desc: "Subtitle siap pakai dari Hormozi sampai bilingual, tinggal pilih.",
    accent: "#7C3AED",
  },
  {
    n: "03",
    title: "Auto-Reframe 9:16",
    desc: "Subjek selalu di tengah frame, otomatis per shot.",
    accent: "#6EE7B7",
  },
];

export default function Features() {
  return (
    <section id="fitur" className="relative py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <Reveal className="mx-auto mb-14 max-w-3xl text-center">
          <div className="mb-4 text-xs font-bold tracking-[0.24em] text-[#EA4C89] uppercase">
            Fitur
          </div>
          <h2 className="text-3xl font-extrabold tracking-[-0.03em] text-[var(--ink)] sm:text-5xl">
            Semua yang bikin klip kamu{" "}
            <span className="text-gradient">berhenti di-scroll</span>
          </h2>
        </Reveal>

        <div className="grid gap-5 md:grid-cols-3">
          {features.map((f, i) => (
            <Reveal key={f.n} delay={i * 0.08}>
              <article className="cf-card group h-full p-7 lg:p-8">
                <div className="flex items-start justify-between">
                  <span
                    className="bg-clip-text text-6xl leading-none font-black tracking-tighter text-transparent"
                    style={{ backgroundImage: `linear-gradient(180deg, ${f.accent}, ${f.accent}22)` }}
                  >
                    {f.n}
                  </span>
                  <span
                    aria-hidden="true"
                    className="mt-2 h-2 w-2 rounded-full transition-transform duration-300 group-hover:scale-150"
                    style={{ backgroundColor: f.accent }}
                  />
                </div>
                <h3 className="mt-6 text-xl font-bold text-[var(--ink)]">{f.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--db-gray)]">{f.desc}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
