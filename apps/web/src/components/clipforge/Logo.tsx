export function ClipForgeLogo({
  compact = false,
  size = "md",
  light = false,
  tone = "dark",
  className = "",
}: {
  compact?: boolean;
  size?: "sm" | "md" | "lg";
  light?: boolean;
  /** "light" memakai aset teks terang untuk background gelap */
  tone?: "dark" | "light";
  className?: string;
}) {
  const h = size === "sm" ? "h-7" : size === "lg" ? "h-auto w-[150px]" : "h-9";
  const src = tone === "light" ? "/logo-cf-wide-light.png" : "/logo-cf-wide.png";
  const img = (
    <img
      src={src}
      alt="ClipForge AI"
      className={`${h} shrink-0 ${tone === "light" ? "cf-logo-light" : ""} ${
        light ? "rounded-xl bg-[var(--db-panel)] px-1.5 py-0.5" : "drop-shadow-sm"
      }`}
    />
  );
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {img}
      {!compact && (
        <div className="sr-only">ClipForge AI</div>
      )}
    </div>
  );
}
