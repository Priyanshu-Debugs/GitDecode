import type { Metadata } from "next";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://gitdecode.app"
).replace(/\/$/, "");

export const SITE_NAME = "GitDecode";
export const SITE_ALTERNATE_NAMES = ["Git Decode", "gitdecode.app"];
export const SITE_GITHUB_URL = "https://github.com/Priyanshu-Debugs/GitDecode";
export const SITE_EMAIL = "gitdecode.support@gmail.com";

export const DEFAULT_TITLE =
  "GitDecode — Codebase Explainer & Understanding Platform";
export const DEFAULT_DESCRIPTION =
  "GitDecode (Git Decode) is an AI codebase explainer for fast codebase understanding. Parse any GitHub repository into Tree-sitter AST graphs, interactive architecture diagrams, blast radius maps, and cited answers.";

export const CORE_KEYWORDS = [
  "codebase explainer",
  "codebase understanding",
  "codebase",
  "git decode",
  "GitDecode",
  "understand any codebase",
  "AI codebase explainer",
  "GitHub repository explainer",
  "codebase intelligence",
  "codebase architecture diagrams",
  "AST knowledge graph",
  "blast radius analysis",
  "vectorless RAG",
  "codebase onboarding",
  "repository dependency graph",
  "developer tools",
];

export const HOME_FAQS = [
  {
    q: "How is GitDecode different from standard vector RAG?",
    a: "Standard RAG chops files into fixed line blocks and ranks by embedding similarity, which breaks call chains. GitDecode parses your code with Tree-sitter into an explicit AST graph stored in PostgreSQL JSONB and runs deterministic BFS traversal.",
  },
  {
    q: "Do you store my LLM API keys on your servers?",
    a: "No. BYOK keys for Google Gemini, OpenAI, Anthropic, and Groq are stored strictly in your browser's localStorage and passed in memory only for the duration of an individual request.",
  },
  {
    q: "Which programming languages are supported?",
    a: "GitDecode parses TypeScript, JavaScript, Python, Go, Rust, C++, Java, Ruby, PHP, and Swift into unified file, class, function, method, and route nodes.",
  },
  {
    q: "How long does indexing a repository take?",
    a: "Most public and private repositories finish shallow cloning, AST parsing, edge stitching, and initial diagram generation in under 60 seconds via asynchronous background workers.",
  },
  {
    q: "Can I use GitDecode for free?",
    a: "Yes. Public repositories are free with GitHub sign-in and no credit card required. Upgrade to Developer Pro or bring your own API key when you need private repos and higher daily limits.",
  },
] as const;

export function createPageMetadata({
  title,
  description,
  path,
  keywords,
  noIndex = false,
}: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
}): Metadata {
  const canonicalUrl = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  return {
    title,
    description,
    keywords: keywords ? [...keywords, ...CORE_KEYWORDS.slice(0, 6)] : undefined,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: path === "/" ? title : `${title} | ${SITE_NAME}`,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      type: "website",
      locale: "en_US",
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: DEFAULT_TITLE,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: path === "/" ? title : `${title} | ${SITE_NAME}`,
      description,
      images: ["/twitter-image"],
    },
    ...(noIndex
      ? {
          robots: {
            index: false,
            follow: false,
            googleBot: {
              index: false,
              follow: false,
            },
          },
        }
      : {}),
  };
}

export function createBreadcrumbSchema(
  items: { name: string; path: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? SITE_URL : `${SITE_URL}${item.path}`,
    })),
  };
}
