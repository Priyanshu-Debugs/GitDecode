import type { Metadata } from "next";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { JsonLd } from "./components/JsonLd";
import { HeroSection } from "./components/landing/HeroSection";
import { HowItWorksSplit } from "./components/landing/HowItWorksSplit";
import { LogoCrosshairGrid } from "./components/landing/LogoCrosshairGrid";
import { CapabilitiesBento } from "./components/landing/CapabilitiesBento";
import { VectorlessComparison } from "./components/landing/VectorlessComparison";
import { SecurityRuledGrid } from "./components/landing/SecurityRuledGrid";
import { ChangelogStrip } from "./components/landing/ChangelogStrip";
import { FaqAccordion } from "./components/landing/FaqAccordion";
import { ClosingCta } from "./components/landing/ClosingCta";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  HOME_FAQS,
  SITE_ALTERNATE_NAMES,
  SITE_NAME,
  SITE_URL,
  createPageMetadata,
} from "./lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
  path: "/",
});

const softwareAppSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_NAME,
  alternateName: SITE_ALTERNATE_NAMES,
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  url: SITE_URL,
  description: DEFAULT_DESCRIPTION,
  featureList: [
    "Deterministic Tree-sitter AST dependency graphs across 10 languages",
    "Vectorless 2-hop BFS codebase Q&A with exact line citations",
    "Interactive Neo4j NVL knowledge graph exploration",
    "Automatic Mermaid architecture, user flow, and data flow diagrams",
    "3-hop downstream blast radius impact analysis",
    "Exportable multi-section architecture audit PDFs",
    "Browser-only BYOK keys for Gemini, OpenAI, Anthropic, and Groq",
  ],
  offers: [
    {
      "@type": "Offer",
      name: "Hobby",
      price: "0",
      priceCurrency: "INR",
      description: "Free forever for public GitHub repositories.",
    },
    {
      "@type": "Offer",
      name: "Developer",
      price: "999",
      priceCurrency: "INR",
      description:
        "Introductory monthly plan for private and production codebases.",
    },
  ],
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: HOME_FAQS.map((item) => ({
    "@type": "Question",
    name: item.q,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.a,
    },
  })),
};

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <JsonLd data={softwareAppSchema} />
      <JsonLd data={faqSchema} />
      <Navbar />
      <main id="main-content" className="flex-1">
        <HeroSection />
        <HowItWorksSplit />
        <LogoCrosshairGrid />
        <CapabilitiesBento />
        <VectorlessComparison />
        <SecurityRuledGrid />
        <ChangelogStrip />
        <FaqAccordion />
        <ClosingCta />
      </main>
      <Footer />
    </div>
  );
}
