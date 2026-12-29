import { PATHS } from "./path";

/** The GA4 web stream's id ("G-..."), read on the server only. Empty: Google Analytics is off (set it in production only). */
export const GA_MEASUREMENT_ID = process.env.GA_MEASUREMENT_ID?.trim() ?? "";

/**
 * The only pages Google Analytics may measure. Never add a signed-in page
 * (its address holds patient ids) or one with a secret link (reset password,
 * unsubscribe): that data must not reach Google.
 */
export const ANALYTICS_PATHS: readonly string[] = [PATHS.home];
