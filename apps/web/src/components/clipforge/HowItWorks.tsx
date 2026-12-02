import { Reveal } from "./Reveal";

const steps = [
  {
    n: "1",
    title: "Tempel link YouTube atau upload video",
    desc: "Podcast, webinar, atau file lokal — AI langsung mulai memproses.",
  },
  {
    n: "2",
    title: "AI cari momen paling kuat dan potong jadi klip",
    desc: "Setiap momen dinilai, yang paling hook dijadikan klip 9:16.",
  },
  {
    n: "3",
    title: "Atur subtitle/hook, render, unduh",
    desc: "Pilih gaya subtitle, tambahkan hook, lalu export siap posting.",
  },
];

export default function HowItWorks() {
  return (
    <section id="cara-kerja" className="relative overflow-hidden py-24 lg:py-32">
      <div aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2 h-72 w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#7C3AED]/10 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
        <Reveal className="mx-auto mb-14 max-w-3xl text-center">
          <div className="mb-4 text-xs font-bold tracking-[0.24em] text-[#EA4C89] uppercase">
            Cara Kerja
          </div>
          <h2 className="text-3xl font-extrabold tracking-[-0.03em] text-[var(--ink)] sm:text-5xl">
            Tiga langkah.{" "}
            <span className="text-gradient">Nol editing manual.</span>
          </h2>
        </Reveal>

        <div className="relative grid gap-5 md:grid-cols-3">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-16 right-[16%] left-[16%] hidden h-px bg-[linear-gradient(90deg,transparent,#EA4C89_35%,#8B5CF6_65%,transparent)] md:block"
          />
          {steps.map((s, i) => (
            <Reveal key={s.n} delay={i * 0.1}>
              <article className="cf-card relative h-full p-7">
                <div
                  className="bg-clip-text text-7xl leading-none font-black tracking-tighter text-transparent"
                  style={{ backgroundImage: "linear-gradient(135deg, #FF7AB6, #8B5CF6)" }}
                >
                  {s.n}
                </div>
                <h3 className="mt-6 text-lg leading-snug font-bold text-[var(--ink)]">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--db-gray)]">{s.desc}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
