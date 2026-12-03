import { z } from "../lib/zod";
import { PaginationQuerySchema } from "./pagination";
import type { ClinicType } from "./clinics";
import type { ClinicHealth, ClinicHealthState } from "../lib/clinic-health";
import type { SubscriptionStatus } from "../lib/subscription";

export const USAGE_FILTERS = ["all", "quiet", "never_used", "active"] as const;
export type UsageFilter = (typeof USAGE_FILTERS)[number];

/** GET /api/platform/usage */
export const UsageQuerySchema = PaginationQuerySchema.extend({
  status: z.enum(USAGE_FILTERS).default("all"),
  search: z.string().trim().min(1).max(100).optional(),
});

export interface ClinicUsageRow {
  id: string;
  name: string;
  clinic_type: ClinicType;
  created_at: string;
  health: ClinicHealth;
  subscription: SubscriptionStatus;
  /** Admins and staff */
  people: number;
  last_sign_in: string | null;
  patients: number;
  /** Patients added in the last USAGE_WINDOW_DAYS */
  patients_recent: number;
  appointments: number;
  /** Appointments booked in the last USAGE_WINDOW_DAYS */
  appointments_recent: number;
}

export interface UsageResponse {
  counts: Record<ClinicHealthState, number>;
  clinics: ClinicUsageRow[];
  total: number;
  page: number;
  limit: number;
}
