import { ArchitectureStackSection } from "@/components/landing/ArchitectureStackSection";
import { AstryxLandingTheme } from "@/components/landing/AstryxLandingTheme";
import { FeaturesGridSection } from "@/components/landing/FeaturesGridSection";
import { HeroSection } from "@/components/landing/HeroSection";
import { HowItWorksSection } from "@/components/landing/HowItWorksSection";
import { InteractiveDemoSection } from "@/components/landing/InteractiveDemoSection";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingNav } from "@/components/landing/LandingNav";
import { ProblemSolutionSection } from "@/components/landing/ProblemSolutionSection";

export default function HomePage() {
  return (
    <AstryxLandingTheme>
      <div className="min-h-screen bg-white text-slate-950">
        <LandingNav />
        <main>
          <HeroSection />
          <ProblemSolutionSection />
          <HowItWorksSection />
          <FeaturesGridSection />
          <InteractiveDemoSection />
          <ArchitectureStackSection />
        </main>
        <LandingFooter />
      </div>
    </AstryxLandingTheme>
  );
}
