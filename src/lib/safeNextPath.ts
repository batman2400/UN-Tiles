const FALLBACK_AFTER_LOGIN = "/profile";
const SAFE_ORIGIN = "https://safe.local";
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;

/**
 * Allow only same-origin relative paths. Rejects protocol-relative URLs,
 * open-redirect tricks (`/@evil`, `//evil`, `/\evil`), encoded slashes, and control characters,
 * while permitting legitimate query parameters (`%20`, `+`) and fragments (`#`).
 */
export function getSafeNextPath(
  raw: string | null | undefined,
  fallback: string = FALLBACK_AFTER_LOGIN
): string {
  if (typeof raw !== "string") return fallback;

  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (CONTROL_CHARS_RE.test(trimmed)) return fallback;

  let decoded: string;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return fallback;
  }

  if (CONTROL_CHARS_RE.test(decoded)) return fallback;
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  if (!decoded.startsWith("/") || decoded.startsWith("//")) return fallback;
  if (trimmed.includes("\\") || decoded.includes("\\")) return fallback;
  if (trimmed.includes("@") || decoded.includes("@")) return fallback;
  if (decoded.includes("://")) return fallback;

  try {
    const parsed = new URL(trimmed, SAFE_ORIGIN);
    if (parsed.origin !== SAFE_ORIGIN) return fallback;
    if (parsed.username || parsed.password) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function loginUrlWithNext(nextPath: string): string {
  const next = getSafeNextPath(nextPath, FALLBACK_AFTER_LOGIN);
  if (next === FALLBACK_AFTER_LOGIN) return "/login";
  return `/login?next=${encodeURIComponent(next)}`;
}
