import { QUIET_AFTER_DAYS } from "../config/usage";

/**
 * Pure rules for "is this clinic using BienSync?" (no database).
 *
 *   never_used  no patient and no appointment ever (it may have signed in)
 *   active      a sign-in, patient or appointment in the last QUIET_AFTER_DAYS days
 *   quiet       used before, but nothing for QUIET_AFTER_DAYS days or more
 */
export type ClinicHealthState = "active" | "quiet" | "never_used";

export interface ClinicHealth {
  state: ClinicHealthState;
  /** The latest sign-in, patient or appointment added (ISO), or null */
  lastActivity: string | null;
  /** Whole days since lastActivity, or null */
  daysSince: number | null;
}

const DAY_MS = 86_400_000;

/** The latest of several ISO instants (nulls ignored), or null. */
export function latest(...instants: (string | null | undefined)[]): string | null {
  let best: string | null = null;
  for (const value of instants) {
    if (value && (!best || Date.parse(value) > Date.parse(best))) best = value;
  }
  return best;
}

export function clinicHealth(
  input: { lastSignIn: string | null; lastPatientAdded: string | null; lastAppointmentAdded: string | null; everUsed: boolean },
  now = new Date()
): ClinicHealth {
  const lastActivity = latest(input.lastSignIn, input.lastPatientAdded, input.lastAppointmentAdded);
  const daysSince = lastActivity ? Math.floor((now.getTime() - Date.parse(lastActivity)) / DAY_MS) : null;
  if (!input.everUsed) return { state: "never_used", lastActivity, daysSince };
  return { state: daysSince !== null && daysSince < QUIET_AFTER_DAYS ? "active" : "quiet", lastActivity, daysSince };
}

/** "today", "yesterday", "5 days ago", "3 months ago", "never" */
export function timeAgo(instant: string | null, now = new Date()): string {
  if (!instant) return "never";
  const days = Math.floor((now.getTime() - Date.parse(instant)) / DAY_MS);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 60) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months < 24 ? `${months} months ago` : `${Math.floor(days / 365)} years ago`;
}
