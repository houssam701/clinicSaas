import { db } from "../prisma/db";

export interface ClinicUsageFacts {
  id: string;
  name: string;
  clinic_type: string;
  created_at: string;
  trial_ends_at: string | null;
  paid_until: string | null;
  people: number;
  last_sign_in: string | null;
  patients: number;
  patients_recent: number;
  last_patient_added: string | null;
  appointments: number;
  appointments_recent: number;
  last_appointment_added: string | null;
}

/**
 * Usage facts for every clinic in a handful of grouped queries (one row per
 * clinic each), however many patients and appointments there are. The
 * platform has tens to hundreds of clinics, so the page filters and sorts
 * these rows in memory and still sends one page at a time.
 */
export class UsageRepository {
  /** `since` is the start of the recent window (ISO instant). */
  static async allClinics(since: string): Promise<ClinicUsageFacts[]> {
    const [clinics, users, patients, patientsRecent, appointments, appointmentsRecent] = await Promise.all([
      db.orm.public.Clinic.select("id", "name", "clinic_type", "created_at", "trial_ends_at", "paid_until").all(),
      db.orm.public.User
        .where((u) => u.clinic_id.isNotNull())
        .groupBy("clinic_id")
        .aggregate((a) => ({ people: a.count(), last_sign_in: a.max("last_sign_in_at") })),
      db.orm.public.Patient
        .where((p) => p.deleted_at.isNull())
        .groupBy("clinic_id")
        .aggregate((a) => ({ count: a.count(), last: a.max("created_at") })),
      db.orm.public.Patient
        .where((p) => p.deleted_at.isNull())
        .where((p) => p.created_at.gte(since))
        .groupBy("clinic_id")
        .aggregate((a) => ({ count: a.count() })),
      db.orm.public.Appointment.groupBy("clinic_id").aggregate((a) => ({ count: a.count(), last: a.max("created_at") })),
      db.orm.public.Appointment
        .where((a) => a.created_at.gte(since))
        .groupBy("clinic_id")
        .aggregate((a) => ({ count: a.count() })),
    ]);

    const byClinic = <T extends { clinic_id: unknown }>(rows: T[]) => new Map(rows.map((r) => [r.clinic_id as string, r]));
    const u = byClinic(users), p = byClinic(patients), pr = byClinic(patientsRecent), a = byClinic(appointments), ar = byClinic(appointmentsRecent);
    const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

    return clinics.map((c) => ({
      id: c.id,
      name: c.name,
      clinic_type: c.clinic_type,
      created_at: c.created_at,
      trial_ends_at: c.trial_ends_at,
      paid_until: c.paid_until,
      people: u.get(c.id)?.people ?? 0,
      last_sign_in: iso(u.get(c.id)?.last_sign_in),
      patients: p.get(c.id)?.count ?? 0,
      patients_recent: pr.get(c.id)?.count ?? 0,
      last_patient_added: iso(p.get(c.id)?.last),
      appointments: a.get(c.id)?.count ?? 0,
      appointments_recent: ar.get(c.id)?.count ?? 0,
      last_appointment_added: iso(a.get(c.id)?.last),
    }));
  }
}
