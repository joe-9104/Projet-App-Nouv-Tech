import type { Metadata } from "next";
import { AiLearningSection } from "@/components/marketing/ai-learning-section";
import { AnalyticsSection } from "@/components/marketing/analytics-section";
import { DocumentIntelligenceSection } from "@/components/marketing/document-intelligence-section";
import { FinalCtaSection } from "@/components/marketing/final-cta-section";
import { HeroSection } from "@/components/marketing/hero-section";
import { HomepageScrollOrchestrator } from "@/components/marketing/homepage-scroll-orchestrator";
import { HowItWorksSection } from "@/components/marketing/how-it-works-section";
import { LearnerModelSection } from "@/components/marketing/learner-model-section";
import { ProductPreviewSection } from "@/components/marketing/product-preview-section";

export const metadata: Metadata = {
  title: "Athenia — Your knowledge. Your pace. Your intelligence.",
  description:
    "An intelligent learning companion that transforms your university courses into personalized learning experiences — with page-level PDF citations and a 4-state epistemic learner model.",
  alternates: {
    canonical: "/",
  },
};

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Athenia",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  description:
    "AI-powered personalized university learning platform featuring page-cited PDF RAG explanations, adaptive quizzes, Focus Mode, and a 4-state learner model.",
};

export default function MarketingLandingPage() {
  return (
    <HomepageScrollOrchestrator>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <HeroSection />
      <HowItWorksSection />
      <DocumentIntelligenceSection />
      <AiLearningSection />
      <LearnerModelSection />
      <AnalyticsSection />
      <ProductPreviewSection />
      <FinalCtaSection />
    </HomepageScrollOrchestrator>
  );
}
