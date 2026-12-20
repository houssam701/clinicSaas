import { getBaseUrl } from "./api";

/**
 * The full public address of a path on this site ("/" → "https://biensync.com/"),
 * for search engines: sitemap, robots.txt, structured data. Comes from
 * NEXT_PUBLIC_APP_URL, so it must be set in production.
 */
export function absoluteUrl(path: string): string {
  return new URL(path, getBaseUrl()).toString();
}
