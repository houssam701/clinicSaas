import { z } from "../lib/zod";
import { PaginationQuerySchema } from "./pagination";
import type { FieldOutputTypes } from "../prisma/generated/contract";
import { isValidCurrency, isValidTimeZone } from "../lib/time-zone";
import { MAX_REMINDER_DAYS } from "../config/reminders";

/** 100 TB: a sanity bound, not a product limit */
const STORAGE_LIMIT_MAX_MB = 100 * 1024 * 1024;

/** An IANA time zone such as "Asia/Beirut". */
const TimeZoneSchema = z.string().trim().refine(isValidTimeZone, "Choose a valid time zone.");

/** An ISO 4217 currency code such as "USD". */
export const CurrencySchema = z.string().trim().toUpperCase().refine(isValidCurrency, "Choose a valid currency.");

// ─── Enum ─────────────────────────────────────────────────────────────────────
// Matches contract.prisma ClinicType enum and Prisma 8 generated types
export enum ClinicType {
  Dentistry = "Dentistry",
  Therapy   = "Therapy",
}

// ─── DB Model — derived directly from Prisma 8 generated contract ─────────────
// Guarantees the types always match what the ORM emits.
// The "ending soon" email bookkeeping (ending_email_*) stays in the job
// (SubscriptionEmailRepository): it is never selected or sent to pages.
export type ClinicModel = Omit<FieldOutputTypes["public"]["Clinic"], "ending_email_for" | "ending_email_hours">;

// ─── Zod Schemas ──────────────────────────────────────────────────────────────

export const CreateClinicSchema = z.object({
  name: z.string().trim().min(1, "Clinic name is required."),
  clinic_type: z.nativeEnum(ClinicType, {
    message: "Clinic type must be Dentistry or Therapy.",
  }),
  timezone: TimeZoneSchema.default("UTC"),
  currency: CurrencySchema.default("USD"),
});

export const UpdateClinicSchema = z
  .object({
    name: z.string().trim().min(1, "Clinic name is required.").optional(),
    clinic_type: z
      .nativeEnum(ClinicType, {
        message: "Clinic type must be Dentistry or Therapy.",
      })
      .optional(),
    timezone: TimeZoneSchema.optional(),
    currency: CurrencySchema.optional(),
    // Subscription and storage: the SuperAdmin only (null clears)
    trial_ends_at: z.iso.date({ error: "Use a date like 2026-12-31." }).nullable().optional(),
    storage_limit_mb: z
      .number({ error: "Enter the limit in GB." })
      .int()
      .min(0, "The limit cannot be negative.")
      .max(STORAGE_LIMIT_MAX_MB, "The limit is too large.")
      .nullable()
      .optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "Provide a clinic name, type, time zone, currency, trial end or storage limit to update.",
  });

// PATCH /api/clinic: an Admin updates their own clinic. The type is not here:
// it decides which clinical fields exist, so only the SuperAdmin changes it.
export const ClinicSettingsSchema = z
  .object({
    name: z.string().trim().min(1, "Clinic name is required.").max(120, "Use at most 120 characters.").optional(),
    timezone: TimeZoneSchema.optional(),
    currency: CurrencySchema.optional(),
    // Appointment reminder emails to patients
    reminders_enabled: z.boolean().optional(),
    reminder_days_before: z
      .number()
      .int()
      .min(1, "Choose between 1 and 7 days.")
      .max(MAX_REMINDER_DAYS, "Choose between 1 and 7 days.")
      .optional(),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: "Provide a setting to update.",
  });

export const DeleteClinicSchema = z.object({
  id: z.string().uuid("Clinic is not a valid ID."),
});

export const ListClinicsQuerySchema = PaginationQuerySchema.extend({
  clinic_type: z.nativeEnum(ClinicType).optional(),
  search: z.string().trim().min(1).optional(),
});

// ─── Inferred Types ───────────────────────────────────────────────────────────
export type CreateClinicInput = z.infer<typeof CreateClinicSchema>;
export type UpdateClinicInput = z.infer<typeof UpdateClinicSchema>;
export type DeleteClinicInput = z.infer<typeof DeleteClinicSchema>;
export type ListClinicsQueryInput = z.infer<typeof ListClinicsQuerySchema>;

export type CreateClinicData = {
  name: string;
  clinic_type: ClinicType;
  timezone: string;
  currency: string;
};

export type UpdateClinicData = {
  trial_ends_at?: string | null;
  storage_limit_mb?: number | null;
  name?: string;
  clinic_type?: ClinicType;
  timezone?: string;
  currency?: string;
  reminders_enabled?: boolean;
  reminder_days_before?: number;
};
