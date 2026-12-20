import { LANDING_FAQ, LANDING_SEO } from "@/config/landing";
import { ASSET_PATHS, PATHS } from "@/config/path";
import { SUPPORT_EMAIL } from "@/config/support";
import { TRIAL_DAYS } from "@/config/subscriptions";
import { absoluteUrl } from "@/lib/site-url";

/**
 * schema.org data (JSON-LD) for search engines and AI assistants: who
 * BienSync is, what the product is, and the FAQ shown on the page. Only facts
 * visible on the page; never ratings or reviews we do not have.
 */
export function LandingStructuredData() {
  const home = absoluteUrl(PATHS.home);
  const organizationId = `${home}#organization`;

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: "BienSync",
        url: home,
        logo: absoluteUrl(ASSET_PATHS.logo),
        email: SUPPORT_EMAIL,
        contactPoint: { "@type": "ContactPoint", contactType: "sales", email: SUPPORT_EMAIL },
      },
      {
        "@type": "WebSite",
        "@id": `${home}#website`,
        name: "BienSync",
        url: home,
        publisher: { "@id": organizationId },
      },
      {
        "@type": "SoftwareApplication",
        name: "BienSync",
        url: home,
        description: LANDING_SEO.description,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web browser",
        featureList: LANDING_SEO.features,
        audience: { "@type": "BusinessAudience", audienceType: LANDING_SEO.audience },
        offers: { "@type": "Offer", description: `${TRIAL_DAYS}-day free trial for every new clinic` },
        publisher: { "@id": organizationId },
      },
      {
        "@type": "FAQPage",
        mainEntity: LANDING_FAQ.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      // "<" escaped so no text in the data can close the script tag
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
