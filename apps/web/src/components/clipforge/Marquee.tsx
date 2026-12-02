const styles = [
  "Hormozi",
  "Karaoke",
  "Mr Beast",
  "Box Highlight",
  "Word Focus",
  "Bilingual",
  "Outline",
  "Pop",
];

export default function Marquee() {
  const row = [...styles, ...styles];
  return (
    <section
      aria-hidden="true"
      className="relative overflow-hidden border-y border-[var(--db-line)] bg-[#0B0A11] py-4"
    >
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-[#07060B] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-[#07060B] to-transparent" />
      <div className="cf-marquee-track flex w-max items-center gap-8">
        {row.map((name, i) => (
          <span key={`${name}-${i}`} className="flex items-center gap-8">
            <span
              className={`text-sm font-bold tracking-[0.22em] whitespace-nowrap uppercase ${
                i % 2 === 0 ? "text-[#F5F3EF]" : "text-[#9A96A8]"
              }`}
            >
              {name}
            </span>
            <span className="h-1 w-1 rounded-full bg-[#EA4C89]" />
          </span>
        ))}
      </div>
    </section>
  );
}
