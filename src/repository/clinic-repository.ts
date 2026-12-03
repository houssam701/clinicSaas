import { db } from "../prisma/db";
import { TRIAL_DAYS } from "../config/subscriptions";
import { platformToday } from "../lib/subscription";
import { addDays } from "../lib/time-zone";
import type {
  ClinicModel,
  ClinicType,
  CreateClinicData,
  UpdateClinicData,
} from "../types/clinics";
import { pageOffset, type PaginatedResult, type PaginationInput } from "../types/pagination";

type ClinicListFilter = {
  clinic_type?: ClinicType;
  search?: string;
};

export class ClinicRepository {
  // ── Queries ──────────────────────────────────────────────────────────────────

  /**
   * Retrieves a clinic by its unique UUID.
   */
  static async findById(id: string): Promise<ClinicModel | null> {
    const clinic = await db.orm.public.Clinic
      .select("id", "name", "clinic_type", "timezone", "currency", "reminders_enabled", "reminder_days_before", "trial_ends_at", "paid_until", "storage_limit_mb", "created_at", "updated_at")
      .first({ id });
    return clinic ?? null;
  }

  /**
   * Finds a clinic by its exact name.
   */
  static async findByName(name: string): Promise<ClinicModel | null> {
    // Case-insensitive, like the unique index on lower(name); \ % _ are matched literally
    const literal = name.replace(/[\\%_]/g, (ch) => `\\${ch}`);
    const clinic = await db.orm.public.Clinic
      .where((c) => c.name.ilike(literal))
      .first();
    return clinic ?? null;
  }

  /** Patients of this clinic that are not deleted (deleting the clinic would erase them). */
  static async countActivePatients(clinicId: string): Promise<number> {
    const result = await db.orm.public.Patient
      .where({ clinic_id: clinicId, deleted_at: null })
      .aggregate((a) => ({ count: a.count() }));
    return result.count;
  }

  /**
   * Lists all clinics with optional filtering by clinic_type and case-insensitive search on name.
   * Results are sorted by creation date descending.
   */
  static async findAll(filter?: ClinicListFilter): Promise<ClinicModel[]> {
    return await ClinicRepository.listQuery(filter)
      .orderBy((c) => c.created_at.desc())
      .all();
  }

  /**
   * Same filters as findAll, one page at a time.
   * The page rows and the total count run in parallel.
   */
  /** Every clinic's id, name and storage limit (for platform-wide storage figures). */
  static async storageLimits(): Promise<{ id: string; name: string; storage_limit_mb: number | null }[]> {
    return db.orm.public.Clinic.select("id", "name", "storage_limit_mb").all();
  }

  /** Every clinic's subscription dates (for the overview's "needs attention"). */
  static async subscriptionDates(): Promise<{ id: string; name: string; trial_ends_at: string | null; paid_until: string | null }[]> {
    return db.orm.public.Clinic.select("id", "name", "trial_ends_at", "paid_until").all();
  }

  static async findPage(
    filter: ClinicListFilter & PaginationInput
  ): Promise<PaginatedResult<ClinicModel>> {
    const query = ClinicRepository.listQuery(filter);
    const [data, agg] = await Promise.all([
      query
        .orderBy((c) => c.created_at.desc())
        .limit(filter.limit)
        .offset(pageOffset(filter))
        .all(),
      query.aggregate((a) => ({ count: a.count() })),
    ]);
    return { data, total: agg.count };
  }

  /** Builds the filtered clinic query shared by findAll and findPage. */
  private static listQuery(filter?: ClinicListFilter) {
    let query = db.orm.public.Clinic.select(
      "id",
      "name",
      "clinic_type",
      "timezone",
      "currency",
      "reminders_enabled",
      "reminder_days_before",
      "trial_ends_at",
      "paid_until",
      "storage_limit_mb",
      "created_at",
      "updated_at"
    );

    const clinicType = filter?.clinic_type;
    if (clinicType) {
      query = query.where({ clinic_type: clinicType });
    }

    const search = filter?.search;
    if (search) {
      query = query.where((c) => c.name.ilike(`%${search}%`));
    }

    return query;
  }

  // ── Mutations ────────────────────────────────────────────────────────────────

  /**
   * Creates a new clinic record in the database.
   */
  static async createClinic(data: CreateClinicData): Promise<ClinicModel> {
    const clinic = await db.orm.public.Clinic
      .select("id", "name", "clinic_type", "timezone", "currency", "reminders_enabled", "reminder_days_before", "trial_ends_at", "paid_until", "storage_limit_mb", "created_at", "updated_at")
      .create({
        name: data.name,
        clinic_type: data.clinic_type,
        timezone: data.timezone,
        currency: data.currency,
        // Every new clinic starts on a free trial (the SuperAdmin can change its end)
        trial_ends_at: addDays(platformToday(), TRIAL_DAYS - 1),
      });
    return clinic;
  }

  /**
   * Updates an existing clinic's details.
   */
  static async updateClinic(
    id: string,
    data: UpdateClinicData
  ): Promise<ClinicModel | null> {
    const updated = await db.orm.public.Clinic
      .where({ id })
      .select("id", "name", "clinic_type", "timezone", "currency", "reminders_enabled", "reminder_days_before", "trial_ends_at", "paid_until", "storage_limit_mb", "created_at", "updated_at")
      .update(data);
    return updated ?? null;
  }

  /**
   * Deletes a clinic and cleanly cascades through its multi-tenant relationships
   * (payments, invoices, appointments, patients with records, and associated staff/users)
   * in strict topological order within a database transaction.
   */
  static async deleteClinic(id: string): Promise<boolean> {
    return await db.transaction(async (tx) => {
      // 1. Delete all payments associated with this clinic
      await tx.orm.public.Payment.where({ clinic_id: id }).deleteAndCount();

      // 2. Delete all invoices associated with this clinic
      await tx.orm.public.Invoice.where({ clinic_id: id }).deleteAndCount();

      // 3. Delete all appointments belonging to this clinic
      await tx.orm.public.Appointment.where({ clinic_id: id }).deleteAndCount();

      // 4a. Dental charts and their history
      await tx.orm.public.DentalChartVersion.where({ clinic_id: id }).deleteAndCount();
      await tx.orm.public.DentalChart.where({ clinic_id: id }).deleteAndCount();

      // 4. Clean up patient documents and medical history before removing patients
      const patients = await tx.orm.public.Patient
        .where({ clinic_id: id })
        .select("id")
        .all();

      for (const patient of patients) {
        await tx.orm.public.SharedMedicalHistory.where({ patient_id: patient.id }).deleteAndCount();
        await tx.orm.public.PatientDocument.where({ patient_id: patient.id }).deleteAndCount();
      }

      await tx.orm.public.Patient.where({ clinic_id: id }).deleteAndCount();

      // 5. Delete permissions for users tied to this clinic before removing the users
      const users = await tx.orm.public.User
        .where({ clinic_id: id })
        .select("id")
        .all();

      for (const user of users) {
        await tx.orm.public.UserPermission.where({ user_id: user.id }).deleteAndCount();
      }

      await tx.orm.public.User.where({ clinic_id: id }).deleteAndCount();

      // 5b. Its subscription payments
      await tx.orm.public.SubscriptionPayment.where({ clinic_id: id }).deleteAndCount();

      // 6. Delete the clinic itself
      await tx.orm.public.Clinic.where({ id }).delete();

      return true;
    });
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  /**
   * Checks whether a clinic exists with the given ID.
   */
  static async exists(id: string): Promise<boolean> {
    const result = await db.orm.public.Clinic
      .where({ id })
      .aggregate((a) => ({ count: a.count() }));
    return result.count > 0;
  }

  /**
   * Returns total count of clinics in the system.
   */
  static async count(): Promise<number> {
    const result = await db.orm.public.Clinic.aggregate((a) => ({ count: a.count() }));
    return result.count;
  }
}
