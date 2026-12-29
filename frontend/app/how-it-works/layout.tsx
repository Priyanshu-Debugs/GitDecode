import type { Metadata } from "next";
import { JsonLd } from "../components/JsonLd";
import { createBreadcrumbSchema, createPageMetadata } from "../lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "How It Works — AST Codebase Explainer Pipeline",
  description:
    "Explore GitDecode's 5-stage codebase understanding pipeline: shallow cloning, Tree-sitter AST parsing, PostgreSQL dependency graph stitching, breadth-first RAG, and multi-agent routing.",
  path: "/how-it-works",
  keywords: [
    "how codebase explainer works",
    "AST parsing pipeline",
    "vectorless RAG architecture",
    "codebase dependency graph",
  ],
});

const breadcrumb = createBreadcrumbSchema([
  { name: "Home", path: "/" },
  { name: "How It Works", path: "/how-it-works" },
]);

export default function HowItWorksLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <JsonLd data={breadcrumb} />
      {children}
    </>
  );
}
