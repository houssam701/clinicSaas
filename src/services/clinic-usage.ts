import { UsageRepository } from "../repository/usage-repository";
import { USAGE_WINDOW_DAYS } from "../config/usage";
import { clinicHealth } from "../lib/clinic-health";
import { platformToday, subscriptionStatus } from "../lib/subscription";
import type { ClinicUsageRow } from "../types/usage";
import type { ClinicType } from "../types/clinics";

/**
 * Every clinic with its usage (Active / Quiet / Never used) and subscription,
 * the clinics least recently active first: the ones to call come first.
 */
export async function clinicUsageRows(now = new Date()): Promise<ClinicUsageRow[]> {
  const since = new Date(now.getTime() - USAGE_WINDOW_DAYS * 86_400_000).toISOString();
  const today = platformToday(now);
  const facts = await UsageRepository.allClinics(since);

  const rows = facts.map((f) => ({
    id: f.id,
    name: f.name,
    clinic_type: f.clinic_type as ClinicType,
    created_at: f.created_at,
    health: clinicHealth(
      {
        lastSignIn: f.last_sign_in,
        lastPatientAdded: f.last_patient_added,
        lastAppointmentAdded: f.last_appointment_added,
        everUsed: f.patients > 0 || f.appointments > 0,
      },
      now
    ),
    subscription: subscriptionStatus(f, today),
    people: f.people,
    last_sign_in: f.last_sign_in,
    patients: f.patients,
    patients_recent: f.patients_recent,
    appointments: f.appointments,
    appointments_recent: f.appointments_recent,
  }));

  // Least recently active first (no activity at all first), then by name
  const time = (r: ClinicUsageRow) => (r.health.lastActivity ? Date.parse(r.health.lastActivity) : -Infinity);
  return rows.sort((a, b) => time(a) - time(b) || a.name.localeCompare(b.name));
}
