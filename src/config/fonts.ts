import { DM_Sans, Outfit, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";

/**
 * The few words that carry the brand get their own typeface; everything else
 * uses the system font. Each is one font file, loaded once.
 */

/** Bold italic serif: the welcome after signing in */
export const displayFont = Playfair_Display({ subsets: ["latin"], style: "italic", weight: "700", display: "swap" });

/** Bold geometric sans: the clinic's name in the top bar */
export const brandFont = Plus_Jakarta_Sans({ subsets: ["latin"], weight: "700", display: "swap" });

/** Public landing page only: geometric headings (Outfit) over a soft sans for text (DM Sans). Exposed as CSS variables. */
export const landingHeadingFont = Outfit({ subsets: ["latin"], weight: ["500", "600", "700"], display: "swap", variable: "--font-landing-heading" });
export const landingBodyFont = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap", variable: "--font-landing-body" });
