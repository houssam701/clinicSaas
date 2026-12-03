import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    serverActions: {
      // Saving a dental chart sends its JSON through a server action. The API
      // caps a chart at 1 MB (DENTAL_CHART_MAX_BYTES); this leaves room above it.
      bodySizeLimit: "2mb",
    },
  },
};

export default nextConfig;
