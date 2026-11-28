import { FinalCta, SiteFooter } from "@/components/landing/closing";
import { Hero } from "@/components/landing/hero";
import { Marquee } from "@/components/landing/marquee";
import { ImpactStats } from "@/components/landing/impact-stats";
import { SiteHeader } from "@/components/landing/site-header";
import { Audiences, Features, HowItWorks, ThreeWays } from "@/components/landing/story-sections";

export default function HomePage() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-pop">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <Hero />
        <Marquee />
        <ThreeWays />
        <HowItWorks />
        <ImpactStats />
        <Audiences />
        <Features />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
