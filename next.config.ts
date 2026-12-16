import type { NextConfig } from "next";
import dns from "node:dns";
import net from "node:net";

/**
 * The API host publishes an IPv6 address, but IPv6 is often unroutable (WSL, many ISPs). Node gives
 * each address only 250ms before trying the next, so a slow IPv4 connect is dropped for the dead IPv6
 * one and the proxied call fails ("Failed to proxy … AggregateError") or the login hangs until retry.
 * Try IPv4 first and give it time to connect; IPv6 stays as the fallback.
 */
dns.setDefaultResultOrder("ipv4first");
net.setDefaultAutoSelectFamilyAttemptTimeout(2000);

/**
 * The Django backend sends no CORS headers, so the browser talks to this Next.js
 * server and these rewrites forward the calls to Django on the same origin.
 */
const API_ORIGIN = (process.env.CSAP_API_ORIGIN ?? "https://app.csapsuite.com").replace(/\/$/, "");

const nextConfig: NextConfig = {
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  // Django routes end with "/": keep the slash when proxying /backend/* calls.
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  // The dev badge defaults to bottom-left, on top of the sidebar's Log out button.
  devIndicators: { position: "bottom-right" },
  async headers() {
    const security = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
    ];
    const prod = process.env.NODE_ENV === "production";
    if (prod) security.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
    // Cloudflare / any CDN: cache static files at the edge, never private API data or pages.
    const year = "public, max-age=31536000, immutable";
    return [
      { source: "/:path*", headers: security },
      {
        // The worker must always be revalidated or updates never reach installed apps.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
      { source: "/manifest.webmanifest", headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }] },
      { source: "/offline.html", headers: [{ key: "Cache-Control", value: "public, max-age=3600" }] },
      { source: "/icons/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
      { source: "/brand/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
      { source: "/screenshots/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] },
      // Next already marks hashed /_next/static immutable; repeated for CDNs that strip it.
      ...(prod ? [{ source: "/_next/static/:path*", headers: [{ key: "Cache-Control", value: year }] }] : []),
      // Salary, attendance, tokens: never stored by a CDN or the browser cache.
      { source: "/backend/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }, { key: "CDN-Cache-Control", value: "no-store" }] },
    ];
  },
  async rewrites() {
    return [
      // `:path*` drops the trailing slash, and Django 301s slash-less API URLs; keep it.
      { source: "/backend/:path*/", destination: `${API_ORIGIN}/:path*/` },
      { source: "/backend/:path*", destination: `${API_ORIGIN}/:path*` },
    ];
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }, { protocol: "http", hostname: "**" }],
  },
};

export default nextConfig;
