/**
 * Clinic subscriptions, paid outside the platform: the SuperAdmin records
 * each payment and BienSync tracks the trial and "paid until" dates.
 * An ended subscription makes the clinic read-only (isReadOnly; the API
 * refuses changes, see clinicReadOnlyError in src/services/api-guard.ts).
 * Rules: src/lib/subscription.ts.
 */

/** A new clinic's free trial, in days (the SuperAdmin can change its end date). */
export const TRIAL_DAYS = 30;

/** Warn this many days before a trial or paid period ends. */
export const ENDING_SOON_DAYS = 7;

/**
 * "Ending soon" emails to the clinic's admins, this many hours before the
 * clinic becomes read-only (the start of the day after the last covered day,
 * UTC). Sent by GET /api/cron/subscription-reminders (run it every hour).
 * A late run sends only the latest step that is due, never two at once.
 */
export const ENDING_EMAIL_HOURS = [48, 24] as const;
export type EndingEmailStep = (typeof ENDING_EMAIL_HOURS)[number];

/** At most this many clinics per run; the rest go on the next run. */
export const ENDING_EMAIL_BATCH_SIZE = 25;

/** How many months one payment can cover. */
export const MAX_PAYMENT_MONTHS = 36;

/** The month counts offered on the payment form. */
export const PAYMENT_MONTH_CHOICES = [1, 3, 6, 12, 24] as const;

/** How the money was received (outside the platform). */
export const SUBSCRIPTION_PAYMENT_METHODS = ["Bank transfer", "Cash", "Card", "Cheque", "Other"] as const;

export type SubscriptionPaymentMethod = (typeof SUBSCRIPTION_PAYMENT_METHODS)[number];

/** Payments per page in a clinic's history. */
export const SUBSCRIPTION_PAYMENTS_PAGE_SIZE = 12;
