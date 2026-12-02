import { ActivityRepository } from "../repository/activity-repository";
import { personName } from "../lib/person-name";
import type { ActivityAction } from "../config/activity";
import type { AuthenticatedSession } from "./api-guard";
import { formatBytes, mbToBytes } from "../lib/storage-size";

/** Who did it, as it was at the time (names change, accounts get deleted). */
export interface Actor {
  id: string | null;
  name: string;
  role: string | null;
}

/** The signed-in user of a request (from authenticate() or auth() after the sign-in check). */
export function actorFrom(session: AuthenticatedSession | { user: { id: string; role: string; name?: string | null; email?: string | null } }): Actor {
  return { id: session.user.id, name: session.user.name || session.user.email || "Unknown user", role: session.user.role };
}

/** A patient acting through a signed email link (no account). */
export const PATIENT_LINK_ACTOR: Actor = { id: null, name: "Patient (email link)", role: null };

/** Someone who proved it by email (password reset), named by their account. */
export const accountActor = (user: { id: string; first_name: string; last_name: string; role: string }): Actor => ({
  id: user.id,
  name: personName(user),
  role: user.role,
});

/**
 * Records one entry in the activity log. Call it in an API route after the
 * change succeeded. A logging failure is reported to the server log and never
 * undoes or blocks the action itself. `summary` is one readable sentence,
 * without medical details.
 */
export async function recordActivity(
  actor: Actor,
  entry: { clinicId: string | null; action: ActivityAction; target: { type: string; id?: string | null }; summary: string }
): Promise<void> {
  try {
    await ActivityRepository.add({
      clinic_id: entry.clinicId,
      actor_id: actor.id,
      actor_name: actor.name.slice(0, 200),
      actor_role: actor.role,
      action: entry.action,
      target_type: entry.target.type,
      target_id: entry.target.id ?? null,
      summary: entry.summary.slice(0, 500),
    });
  } catch (error) {
    console.error(`[activity] could not record ${entry.action}:`, error instanceof Error ? error.message : error);
  }
}

// ─── Wording helpers for summaries ────────────────────────────────────────────

/** "Rita Khoury" */
export const nameOf = (p: { first_name: string; last_name: string } | null | undefined) =>
  p ? personName(p) : "an unknown person";

/** "“Implant” (Rita Khoury)" for a treatment. */
export const treatmentText = (invoice: { title: string | null; patient: { first_name: string; last_name: string } | null }) =>
  `“${invoice.title ?? "Treatment"}” (${nameOf(invoice.patient)})`;

/** An amount in the clinic's currency, e.g. "$300.00" (one small query). */
export async function moneyText(clinicId: string, amount: string): Promise<string> {
  const { ClinicRepository } = await import("../repository/clinic-repository");
  const { formatMoney, toCents } = await import("../lib/money");
  const clinic = await ClinicRepository.findById(clinicId);
  return formatMoney(toCents(amount), clinic?.currency);
}

type ClinicSettingsShape = {
  name: string;
  clinic_type?: string;
  timezone: string;
  currency: string;
  reminders_enabled: boolean;
  reminder_days_before: number;
  trial_ends_at?: string | null;
  storage_limit_mb?: number | null;
};

/** "time zone UTC → Asia/Beirut, reminders turned on" (only what changed). */
export function clinicChanges(before: ClinicSettingsShape, after: ClinicSettingsShape): string[] {
  const out: string[] = [];
  if (after.name !== before.name) out.push(`name “${before.name}” → “${after.name}”`);
  if (after.clinic_type && after.clinic_type !== before.clinic_type) out.push(`type ${before.clinic_type} → ${after.clinic_type}`);
  if (after.timezone !== before.timezone) out.push(`time zone ${before.timezone} → ${after.timezone}`);
  if (after.currency !== before.currency) out.push(`currency ${before.currency} → ${after.currency}`);
  if (after.reminders_enabled !== before.reminders_enabled) out.push(`appointment reminders turned ${after.reminders_enabled ? "on" : "off"}`);
  if (after.reminder_days_before !== before.reminder_days_before) {
    out.push(`reminders ${before.reminder_days_before} → ${after.reminder_days_before} day(s) before`);
  }
  if ((after.trial_ends_at ?? null) !== (before.trial_ends_at ?? null)) {
    out.push(`trial end ${before.trial_ends_at ?? "none"} → ${after.trial_ends_at ?? "none"}`);
  }
  if ((after.storage_limit_mb ?? null) !== (before.storage_limit_mb ?? null)) {
    const limit = (mb?: number | null) => (mb === null || mb === undefined ? "no limit" : formatBytes(mbToBytes(mb)));
    out.push(`storage limit ${limit(before.storage_limit_mb)} → ${limit(after.storage_limit_mb)}`);
  }
  return out;
}

/** "Rita Khoury on Tue 1 Dec at 09:00" in the clinic's time zone (one small query). */
export async function appointmentText(appt: {
  clinic_id: string;
  scheduled_time: string;
  patient: { first_name: string; last_name: string } | null;
}): Promise<string> {
  const { ClinicRepository } = await import("../repository/clinic-repository");
  const { formatDay, formatTime, zonedParts } = await import("../lib/time-zone");
  const zone = (await ClinicRepository.findById(appt.clinic_id))?.timezone ?? "UTC";
  const at = new Date(appt.scheduled_time);
  return `${nameOf(appt.patient)} on ${formatDay(zonedParts(at, zone).date)} at ${formatTime(at, zone)}`;
}
