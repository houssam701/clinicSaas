/**
 * Clinic usage (the SuperAdmin's Usage page): is each clinic actually using
 * BienSync? Rules: src/lib/clinic-health.ts.
 */

/** No sign-in, patient or appointment for this many days: the clinic is "Quiet". */
export const QUIET_AFTER_DAYS = 14;

/** The recent-activity window shown per clinic (appointments and patients added). */
export const USAGE_WINDOW_DAYS = 30;
