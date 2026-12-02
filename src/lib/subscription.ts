import { ENDING_EMAIL_HOURS, ENDING_SOON_DAYS, type EndingEmailStep } from "../config/subscriptions";
import { SUPPORT_EMAIL } from "../config/support";
import { addDays } from "./time-zone";

/**
 * Pure rules for clinic subscriptions (no database). Dates are YYYY-MM-DD
 * calendar days, compared as text (same format, so text order is date order).
 */

/**
 *   trial    on the free trial (trial_ends_at is today or later)
 *   active   paid (paid_until is today or later)
 *   expired  the trial or the last paid period is over
 *   none     no trial and no payment yet
 */
export type SubscriptionState = "trial" | "active" | "expired" | "none";

export interface SubscriptionStatus {
  state: SubscriptionState;
  /** The last covered day (trial or paid), or the day it ended; null for "none" */
  endsOn: string | null;
  /** Days from today to endsOn (negative once over); null for "none" */
  daysLeft: number | null;
  /** Trial or paid period ending within ENDING_SOON_DAYS */
  endingSoon: boolean;
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  const ms = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
  return Math.round((ms(to) - ms(from)) / 86_400_000);
}

/** Today as YYYY-MM-DD (UTC: the platform has no single time zone). */
export const platformToday = (now = new Date()) => now.toISOString().slice(0, 10);

/** The clinic's subscription on `today`. A payment wins over a trial. */
export function subscriptionStatus(
  clinic: { trial_ends_at: string | null; paid_until: string | null },
  today: string
): SubscriptionStatus {
  const covered = (end: string | null) => !!end && end >= today;
  const status = (state: SubscriptionState, endsOn: string | null): SubscriptionStatus => {
    const daysLeft = endsOn ? daysBetween(today, endsOn) : null;
    return { state, endsOn, daysLeft, endingSoon: (state === "trial" || state === "active") && daysLeft !== null && daysLeft <= ENDING_SOON_DAYS };
  };

  if (covered(clinic.paid_until)) return status("active", clinic.paid_until);
  if (covered(clinic.trial_ends_at)) return status("trial", clinic.trial_ends_at);
  const lastEnd = [clinic.paid_until, clinic.trial_ends_at].filter((d): d is string => !!d).sort().pop() ?? null;
  return lastEnd ? status("expired", lastEnd) : status("none", null);
}

/**
 * An ended subscription makes the clinic read-only: its people can still sign
 * in, view and download everything, but not add, change or delete. A clinic
 * with no trial and no payment ("none") is not blocked.
 */
export const isReadOnly = (clinic: { trial_ends_at: string | null; paid_until: string | null }, today = platformToday()) =>
  subscriptionStatus(clinic, today).state === "expired";

/** When the clinic becomes read-only: the start of the day after `endsOn` (UTC). */
export const readOnlyFrom = (endsOn: string) => new Date(`${addDays(endsOn, 1)}T00:00:00.000Z`);

/**
 * The "ending soon" email step due at `now` for a period ending on `endsOn`:
 * 24 within the last 24 hours, 48 within the 24 hours before, else null.
 */
export function endingEmailStep(endsOn: string, now = new Date()): EndingEmailStep | null {
  const hoursLeft = (readOnlyFrom(endsOn).getTime() - now.getTime()) / 3_600_000;
  if (hoursLeft <= 0) return null;
  // Smallest first: the latest step that is due wins
  return [...ENDING_EMAIL_HOURS].sort((a, b) => a - b).find((h) => hoursLeft <= h) ?? null;
}

/** What a refused change says (shown in the form or next to the button). */
export const READ_ONLY_MESSAGE =
  `Your clinic's BienSync subscription has ended, so BienSync is read-only: you can view everything, ` +
  `but not add, change or delete. Contact BienSync at ${SUPPORT_EMAIL} to renew it.`;

/**
 * Adds calendar months to a date, keeping the day where it exists:
 * 2026-01-31 + 1 month → 2026-02-28.
 */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

/**
 * The days a new payment of `months` covers: it starts the day after the
 * current paid period (so paying early adds to it), or today when nothing
 * is paid ahead (a trial left over is not added to it).
 */
export function nextPeriod(paidUntil: string | null, today: string, months: number): { start: string; end: string } {
  const start = paidUntil && paidUntil >= today ? addDays(paidUntil, 1) : today;
  return { start, end: addDays(addMonths(start, months), -1) };
}
