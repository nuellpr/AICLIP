"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Animasi masuk saat elemen terlihat. Elemen yang sudah ada di viewport
 * dianimasikan saat load; elemen di bawah fold menunggu sampai di-scroll.
 * Tanpa JS / reduced-motion, konten tetap terlihat.
 */
export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // "load" = animasi saat load (default, aman tanpa JS), "hidden" = menunggu scroll.
  const [phase, setPhase] = useState<"load" | "hidden" | "shown">("load");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Animasi tetap aktif walau OS melaporkan reduce-motion (permintaan pemilik).
    if (typeof IntersectionObserver === "undefined") return;

    // Sudah terlihat (atau hampir): biarkan animasi load berjalan.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;

    setPhase("hidden");
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setPhase("shown");
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`${phase === "hidden" ? "cf-wait" : "cf-rise"} ${className}`}
      style={delay ? { animationDelay: `${delay}s` } : undefined}
    >
      {children}
    </div>
  );
}
