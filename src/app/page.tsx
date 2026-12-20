import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";
import { redirectIfAuthenticated } from "@/services/page-guard";

export const metadata: Metadata = {
  title: "BienSync | Clinic management: patients, appointments and finances",
  description:
    "BienSync brings your clinic's patients, appointments, treatments, payments and reports into one place your whole team can use.",
};

/** Signed out: the public landing page. Signed in: straight to your role's home. */
export default async function Home() {
  await redirectIfAuthenticated();
  return <LandingPage />;
}
