import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";

/**
 * The few words that carry the brand get their own typeface; everything else
 * uses the system font. Each is one font file, loaded once.
 */

/** Bold italic serif: the welcome after signing in */
export const displayFont = Playfair_Display({ subsets: ["latin"], style: "italic", weight: "700", display: "swap" });

/** Bold geometric sans: the clinic's name in the top bar */
export const brandFont = Plus_Jakarta_Sans({ subsets: ["latin"], weight: "700", display: "swap" });
