import type { Metadata } from "next";
import { JsonLd } from "../components/JsonLd";
import { createBreadcrumbSchema, createPageMetadata } from "../lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Pricing — Free & Pro Plans",
  description:
    "Start explaining public GitHub repositories for free on the Hobby plan. Upgrade to Developer Pro for private repositories, deeper depth-3 BFS scans, and priority indexing.",
  path: "/pricing",
  keywords: [
    "GitDecode pricing",
    "free codebase explainer",
    "AI code analysis pricing",
  ],
});

const breadcrumb = createBreadcrumbSchema([
  { name: "Home", path: "/" },
  { name: "Pricing", path: "/pricing" },
]);

export default function PricingLayout({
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
