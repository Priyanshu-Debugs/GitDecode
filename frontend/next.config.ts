import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const NOINDEX_HEADER = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
];

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://www.googletagmanager.com`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https:",
      "connect-src 'self' http://localhost:8000 http://127.0.0.1:8000 https: wss:",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/dashboard", headers: NOINDEX_HEADER },
      { source: "/dashboard/:path*", headers: NOINDEX_HEADER },
      { source: "/admin", headers: NOINDEX_HEADER },
      { source: "/admin/:path*", headers: NOINDEX_HEADER },
      { source: "/auth/:path*", headers: NOINDEX_HEADER },
      { source: "/pricing/checkout", headers: NOINDEX_HEADER },
    ];
  },
};

export default nextConfig;
