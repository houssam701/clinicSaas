import Script from "next/script";
import { ANALYTICS_PATHS, GA_MEASUREMENT_ID } from "@/config/analytics";
import { EXTERNAL_URLS } from "@/config/path";

/**
 * Google Analytics for the public landing page.
 *
 * The script stays in memory when a visitor goes on to sign in without a full
 * page load, and would then report every page they open. Google checks
 * `window["ga-disable-<id>"]` before each hit, so it is a getter here: true
 * (send nothing) on any page outside ANALYTICS_PATHS.
 */
export function GoogleAnalytics() {
  if (!GA_MEASUREMENT_ID) return null;

  const id = JSON.stringify(GA_MEASUREMENT_ID);
  const setup = `
    Object.defineProperty(window, "ga-disable-" + ${id}, {
      configurable: true,
      get: function () { return !${JSON.stringify(ANALYTICS_PATHS)}.includes(location.pathname); }
    });
    window.dataLayer = window.dataLayer || [];
    function gtag() { dataLayer.push(arguments); }
    gtag("js", new Date());
    gtag("config", ${id}, { allow_google_signals: false, allow_ad_personalization_signals: false });
  `;

  return (
    <>
      <Script id="google-analytics-setup" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: setup }} />
      <Script id="google-analytics" strategy="afterInteractive" src={EXTERNAL_URLS.googleTag(GA_MEASUREMENT_ID)} />
    </>
  );
}
