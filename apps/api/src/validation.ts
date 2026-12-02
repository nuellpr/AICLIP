const ALLOWED_SOURCE_HOSTS = [
  'youtube.com',
  'youtu.be',
  'tiktok.com',
  'instagram.com',
  'facebook.com',
  'fb.watch',
  'x.com',
  'twitter.com',
];

export function isAllowedSourceUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return ALLOWED_SOURCE_HOSTS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

export function normalizeClipCount(raw: unknown, fallback = 3): number {
  const value = Number.parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(10, Math.max(1, value));
}

export function normalizeTargetDuration(raw: unknown): string {
  return raw === '61-180' ? '61-180' : '30-60';
}

export function normalizeCreditAmount(raw: unknown): number | null {
  const amount = Number(raw ?? 50);
  if (!Number.isInteger(amount) || amount < 0 || amount > 1_000_000) return null;
  return amount;
}
