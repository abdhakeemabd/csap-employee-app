import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/redirect";

const TOKEN_COOKIE = "csap_token";
const PUBLIC = ["/login"];

/** Optimistic route guard: real authorisation happens on the Django side. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasToken = !!request.cookies.get(TOKEN_COOKIE)?.value;
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"));

  if (pathname === "/") {
    return NextResponse.redirect(new URL(hasToken ? "/dashboard" : "/login", request.url));
  }
  if (!hasToken && !isPublic) {
    const url = new URL("/login", request.url);
    const next = safeNext(pathname + request.nextUrl.search);
    if (next) url.searchParams.set("next", next);
    return NextResponse.redirect(url);
  }
  if (hasToken && isPublic) {
    // Already signed in: honour ?next= instead of always landing on the dashboard.
    const next = safeNext(request.nextUrl.searchParams.get("next"));
    return NextResponse.redirect(new URL(next ?? "/dashboard", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Public files (PWA worker, manifest, offline page, icons) must load while signed out.
  matcher: ["/((?!backend|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|offline.html|icons/|brand/|screenshots/|.*\\.(?:png|jpg|jpeg|svg|webp|ico|js|webmanifest|txt|html)$).*)"],
};
