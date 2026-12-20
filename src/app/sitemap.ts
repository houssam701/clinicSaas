import type { MetadataRoute } from "next";
import { PATHS } from "@/config/path";
import { absoluteUrl } from "@/lib/site-url";

/**
 * /sitemap.xml: the public pages search engines should index. Only final
 * addresses of pages that are not noindex. A new public page goes here.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl(PATHS.home), changeFrequency: "monthly", priority: 1 },
    { url: absoluteUrl(PATHS.login), changeFrequency: "yearly", priority: 0.3 },
  ];
}
