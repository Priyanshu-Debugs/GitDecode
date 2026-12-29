import type { MetadataRoute } from "next";
import { SITE_URL } from "./lib/seo";

const DISALLOWED_PATHS = [
  "/dashboard",
  "/dashboard/",
  "/admin",
  "/admin/",
  "/auth",
  "/auth/",
  "/api",
  "/api/",
  "/pricing/checkout",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: DISALLOWED_PATHS,
      },
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ClaudeBot",
          "PerplexityBot",
          "Google-Extended",
        ],
        allow: "/",
        disallow: DISALLOWED_PATHS,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
