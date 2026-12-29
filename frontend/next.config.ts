import type { NextConfig } from "next";

const NOINDEX_HEADER = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
];

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  async headers() {
    return [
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
