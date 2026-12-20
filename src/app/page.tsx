import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";
import { LANDING_SEO } from "@/config/landing";
import { PATHS } from "@/config/path";
import { redirectIfAuthenticated } from "@/services/page-guard";

// The canonical and og:url become absolute through metadataBase (root layout)
export const metadata: Metadata = {
  title: LANDING_SEO.title,
  description: LANDING_SEO.description,
  alternates: { canonical: PATHS.home },
  openGraph: { type: "website", siteName: "BienSync", url: PATHS.home, title: LANDING_SEO.title, description: LANDING_SEO.description },
  twitter: { card: "summary_large_image", title: LANDING_SEO.title, description: LANDING_SEO.description },
};

/** Signed out: the public landing page. Signed in: straight to your role's home. */
export default async function Home() {
  await redirectIfAuthenticated();
  return <LandingPage />;
}
