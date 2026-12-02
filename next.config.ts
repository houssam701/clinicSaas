import type { NextConfig } from "next";

/**
 * Sent with every page and API answer. HTTPS-only (Strict-Transport-Security)
 * is already added by the host (Vercel).
 */
const SECURITY_HEADERS = [
  // No other site may show BienSync inside a frame (clickjacking)
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  // Browsers use the declared file type, never guess one (an upload can't run as a page)
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites see only "biensync.com" in links followed from BienSync, never the page path
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // BienSync uses none of these; no page or script may ask for them
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    serverActions: {
      // Saving a dental chart sends its JSON through a server action. The API
      // caps a chart at 1 MB (DENTAL_CHART_MAX_BYTES); this leaves room above it.
      bodySizeLimit: "2mb",
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
};

export default nextConfig;
