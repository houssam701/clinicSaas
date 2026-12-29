import "@/styles/landing.css";
import { landingBodyFont, landingHeadingFont } from "@/config/fonts";
import { cn } from "@/lib/utils";
import { AboutSection } from "./about-section";
import { BackToTop } from "./back-to-top";
import { ContactCta } from "./contact-cta";
import { FaqSection } from "./faq-section";
import { FeatureStrip } from "./feature-strip";
import { GoogleAnalytics } from "./google-analytics";
import { LandingFooter } from "./landing-footer";
import { LandingHero } from "./landing-hero";
import { LandingMotion } from "./landing-motion";
import { LandingNav } from "./landing-nav";
import { LandingStructuredData } from "./landing-structured-data";
import { MarqueeBand } from "./marquee-band";
import { ModulesSection } from "./modules-section";
import { SpecialtiesSection } from "./specialties-section";
import { SecuritySection } from "./security-section";
import { StepsSection } from "./steps-section";

/** The public page signed-out visitors see at "/". */
export function LandingPage() {
  return (
    <LandingMotion className={cn("landing", landingHeadingFont.variable, landingBodyFont.variable)}>
      <GoogleAnalytics />
      <LandingStructuredData />
      <LandingNav />
      <main>
        <LandingHero />
        <FeatureStrip />
        <AboutSection />
        <ModulesSection />
        <SpecialtiesSection />
        <MarqueeBand />
        <StepsSection />
        <SecuritySection />
        <FaqSection />
        <ContactCta />
      </main>
      <LandingFooter />
      <BackToTop />
    </LandingMotion>
  );
}
