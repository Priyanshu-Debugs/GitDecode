import type { Metadata } from "next";
import { JsonLd } from "../components/JsonLd";
import { createBreadcrumbSchema, createPageMetadata } from "../lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Supported Languages — Tree-sitter AST Analysis",
  description:
    "See how GitDecode explains TypeScript, JavaScript, Python, Go, Rust, C++, Java, Ruby, PHP, and Swift codebases using Tree-sitter grammars and unified dependency graphs.",
  path: "/languages",
  keywords: [
    "Tree-sitter codebase analysis",
    "TypeScript codebase explainer",
    "Python codebase explainer",
    "multi-language AST parser",
  ],
});

const breadcrumb = createBreadcrumbSchema([
  { name: "Home", path: "/" },
  { name: "Languages", path: "/languages" },
]);

export default function LanguagesLayout({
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
