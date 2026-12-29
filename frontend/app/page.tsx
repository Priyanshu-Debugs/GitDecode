import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { FloatingAskBar } from "./components/FloatingAskBar";
import { HeroSection } from "./components/landing/HeroSection";
import { HowItWorksSplit } from "./components/landing/HowItWorksSplit";
import { LogoCrosshairGrid } from "./components/landing/LogoCrosshairGrid";
import { CapabilitiesBento } from "./components/landing/CapabilitiesBento";
import { VectorlessComparison } from "./components/landing/VectorlessComparison";
import { SecurityRuledGrid } from "./components/landing/SecurityRuledGrid";
import { ChangelogStrip } from "./components/landing/ChangelogStrip";
import { FaqAccordion } from "./components/landing/FaqAccordion";
import { ClosingCta } from "./components/landing/ClosingCta";

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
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
      <FloatingAskBar />
    </div>
  );
}
