import type { MetadataRoute } from "next";
import { PRIVATE_PATH_PREFIXES, SEO_PATHS } from "@/config/path";
import { absoluteUrl } from "@/lib/site-url";

/**
 * /robots.txt. Every crawler, search engines and AI assistants included
 * (Googlebot, Bingbot, OAI-SearchBot, Claude-SearchBot, PerplexityBot, ...),
 * may read the public pages; the signed-in areas and the API stay closed.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: [...PRIVATE_PATH_PREFIXES] }],
    sitemap: absoluteUrl(SEO_PATHS.sitemap),
  };
}
