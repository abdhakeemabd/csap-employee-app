/** Only same-site paths are allowed after login (blocks open redirects and /login loops). */
export function safeNext(v: string | null | undefined): string | null {
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return null;
  if (v === "/" || v === "/login" || v.startsWith("/login?") || v.startsWith("/login/")) return null;
  return v;
}

/** /login URL that brings the user back to where they were. */
export function loginUrl(next?: string | null, extra?: Record<string, string>) {
  const p = new URLSearchParams(extra);
  const n = safeNext(next);
  if (n) p.set("next", n);
  const q = p.toString();
  return q ? `/login?${q}` : "/login";
}

export const currentPath = () => (typeof window === "undefined" ? null : window.location.pathname + window.location.search);
