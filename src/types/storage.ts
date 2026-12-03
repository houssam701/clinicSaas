import { z } from "../lib/zod";
import { PaginationQuerySchema } from "./pagination";
import type { ClinicType } from "./clinics";

/** GET /api/platform/storage */
export const PlatformStorageQuerySchema = PaginationQuerySchema.extend({
  search: z.string().trim().min(1).max(100).optional(),
});

export type ClinicStorageState = "ok" | "almost_full" | "full" | "unlimited";

export interface ClinicStorageRow {
  id: string;
  name: string;
  clinic_type: ClinicType;
  used_bytes: number;
  files: number;
  /** null = no limit */
  limit_mb: number | null;
  state: ClinicStorageState;
}

export interface PlatformStorageResponse {
  /** The whole bucket's use by clinics (uploaded documents) */
  totals: { used_bytes: number; files: number; clinics_almost_full: number; clinics_full: number; clinics_without_limit: number };
  clinics: ClinicStorageRow[];
  total: number;
  page: number;
  limit: number;
}
