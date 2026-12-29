import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import FeedbackSection from "@/app/components/FeedbackSection";
import { CornerBrackets } from "@/app/components/blueprint/BlueprintPrimitives";
import { PageHeroBlueprint } from "@/app/components/blueprint/PageHeroBlueprint";
import { ScrollReveal } from "@/app/components/blueprint/ScrollReveal";

export default function FeedbackPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <Navbar />
      <main id="main-content" className="flex-1 bg-[#F5F7F6] pt-[var(--navbar-height)]">
        <PageHeroBlueprint
          eyebrow="Feedback"
          eyebrowTone="green"
          titleLines={["Share feedback"]}
          subtitle="Tell us what is working well, report an issue, or request a new capability. Every note is read directly by our engineering team."
          figure="keyboard"
          activeKeyLabel="FEEDBACK"
          figureLabel="FEEDBACK"
          edgeFill="#F5F7F6"
          compact
        />
        <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-8 sm:py-18">
          <ScrollReveal delay={0.08} className="relative mx-auto max-w-[780px] border border-dashed border-[rgba(6,35,20,0.22)] bg-white p-4 sm:p-6">
            <CornerBrackets color="#118D4F" size={12} stroke={1.4} />
            <FeedbackSection />
          </ScrollReveal>
        </div>
      </main>
      <Footer />
    </div>
  );
}
