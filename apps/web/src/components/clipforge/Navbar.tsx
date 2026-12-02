"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LogOut, Menu, Settings, X } from "lucide-react";
import { ClipForgeLogo } from "./Logo";
import { clearAuthSession, getStoredUser, type AuthUser } from "@/lib/auth";

const links = [
  { href: "#fitur", label: "Fitur" },
  { href: "#cara-kerja", label: "Cara Kerja" },
  { href: "#gaya-subtitle", label: "Gaya Subtitle" },
  { href: "#harga", label: "Harga" },
];

function UserMenu({ user, onNavigate, onLogout }: { user: AuthUser; onNavigate?: () => void; onLogout?: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const initial = (user.name || user.email || "?").trim().charAt(0).toUpperCase();

  const logout = () => {
    clearAuthSession();
    setOpen(false);
    onLogout?.();
    router.push("/home");
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        aria-label="Menu profil"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-[var(--db-line)] bg-white/5 py-1 pl-1 pr-1 transition-colors hover:bg-white/10 lg:pr-3"
      >
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.image} alt="" className="h-8 w-8 rounded-full object-cover" />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EA4C89] text-sm font-bold text-white">
            {initial}
          </span>
        )}
        <span className="hidden max-w-[120px] truncate text-sm font-medium text-[var(--ink)] lg:block">
          {user.name || user.email}
        </span>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-xl border border-[var(--db-line)] bg-[#14131D] py-1 shadow-2xl">
          <div className="border-b border-[var(--db-line)] px-3 py-2">
            <p className="truncate text-sm font-semibold text-[var(--ink)]">{user.name || "Kreator"}</p>
            <p className="truncate text-xs text-[var(--db-gray)]">{user.email}</p>
          </div>
          <Link
            href="/dashboard"
            onClick={() => { setOpen(false); onNavigate?.(); }}
            className="flex items-center gap-2 px-3 py-2 text-sm text-[var(--ink)] hover:bg-white/5 hover:text-[#EA4C89]"
          >
            Dashboard
          </Link>
          <Link
            href="/dashboard/settings"
            onClick={() => { setOpen(false); onNavigate?.(); }}
            className="flex items-center gap-2 px-3 py-2 text-sm text-[var(--ink)] hover:bg-white/5 hover:text-[#EA4C89]"
          >
            <Settings size={15} />
            Pengaturan
          </Link>
          <button
            onClick={logout}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[#FCA5A5] hover:bg-white/5"
          >
            <LogOut size={15} />
            Keluar
          </button>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    setUser(getStoredUser());
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const authed = !!user;

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch (_e) {
      /* ignore */
    }
    clearAuthSession();
    setUser(null);
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300 ${
        scrolled || open
          ? "border-[var(--db-line)] bg-[rgba(7,6,11,0.82)] backdrop-blur-xl"
          : "border-transparent bg-transparent"
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 lg:h-20 lg:px-8">
        <Link href="/home" aria-label="ClipForge AI — beranda" className="flex shrink-0 items-center">
          <ClipForgeLogo tone="light" size="lg" />
        </Link>

        <div className="cf-glass hidden items-center gap-1 rounded-full p-1.5 text-sm font-medium lg:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="group relative rounded-full px-4 py-2 text-[var(--db-gray)] transition-colors hover:text-[var(--ink)]"
            >
              {l.label}
              <span
                aria-hidden="true"
                className="absolute inset-x-4 -bottom-0.5 h-px origin-left scale-x-0 rounded-full bg-[linear-gradient(90deg,#FF7AB6,#8B5CF6)] transition-transform duration-300 group-hover:scale-x-100"
              />
            </a>
          ))}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          {authed && user ? (
            <UserMenu user={user} onLogout={handleLogout} />
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-full px-4 py-2 text-sm font-medium text-[var(--db-gray)] transition-colors hover:text-[var(--ink)]"
              >
                Masuk
              </Link>
              <Link
                href="/login"
                className="cf-btn-grad rounded-full px-5 py-2.5 text-sm font-bold"
              >
                Mulai Gratis
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-xl border border-[var(--db-line)] bg-white/5 text-[var(--ink)] transition-colors hover:bg-white/10 lg:hidden"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Tutup menu" : "Buka menu"}
          aria-expanded={open}
          aria-controls="cf-mobile-menu"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="cf-mobile-menu"
            key="mobile-menu"
            initial={reduce ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: reduce ? 0 : 0.28, ease: [0.21, 0.47, 0.32, 0.98] }}
            className="overflow-hidden border-t border-[var(--db-line)] bg-[rgba(7,6,11,0.96)] lg:hidden"
          >
            <div className="flex flex-col gap-1 px-5 py-4">
              {links.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-3 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-white/5 hover:text-[#EA4C89]"
                >
                  {l.label}
                </a>
              ))}

              <div className="mt-3 flex gap-3 border-t border-[var(--db-line)] pt-4">
                {authed && user ? (
                  <div className="flex w-full items-center justify-between gap-3 [&>div]:w-full [&_button]:w-full [&_button]:justify-center">
                    <UserMenu user={user} onNavigate={() => setOpen(false)} onLogout={() => { setOpen(false); handleLogout(); }} />
                  </div>
                ) : (
                  <>
                    <Link
                      href="/login"
                      onClick={() => setOpen(false)}
                      className="flex-1 rounded-full border border-[var(--db-line)] px-4 py-2.5 text-center text-sm font-medium text-[var(--ink)]"
                    >
                      Masuk
                    </Link>
                    <Link
                      href="/login"
                      onClick={() => setOpen(false)}
                      className="cf-btn-grad flex-1 rounded-full px-4 py-2.5 text-center text-sm font-bold"
                    >
                      Mulai Gratis
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
