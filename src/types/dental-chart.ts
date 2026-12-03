import { z } from "../lib/zod";
import { PaginationQuerySchema } from "./pagination";

/** A saved chart may not be larger than this (JSON text). Real charts are a few dozen KB. */
export const DENTAL_CHART_MAX_BYTES = 1_000_000;

export const DENTAL_CHART_VERSIONS_PAGE_SIZE = 10;

/** The odontogram's own state: the status chart and, if any, the treatment plan. */
const ChartDataSchema = z.object({
  status: z.record(z.string(), z.unknown()),
  plan: z.record(z.string(), z.unknown()).nullable().optional(),
});

/** PUT /api/patients/[id]/dental-chart */
export const SaveDentalChartSchema = z.object({
  data: ChartDataSchema,
  /** The library version that wrote `data`, e.g. "2.8.0" */
  format: z.string().trim().min(1).max(20),
  /** The visit this save belongs to, if opened from an appointment */
  appointment_id: z.string().uuid().nullable().optional(),
  /**
   * `updated_at` of the chart the user opened (null: there was none yet).
   * A different value means someone saved in between: the save is refused.
   */
  expected_updated_at: z.string().nullable(),
});

export const ListDentalChartVersionsQuerySchema = PaginationQuerySchema.extend({});

export type SaveDentalChartInput = z.infer<typeof SaveDentalChartSchema>;
export type DentalChartData = z.infer<typeof ChartDataSchema>;

export interface DentalChartView {
  id: string;
  data: DentalChartData;
  format: string;
  updated_at: string;
  updated_by_name: string;
}

export interface DentalChartVersionSummary {
  id: string;
  created_at: string;
  saved_by_name: string;
  appointment_id: string | null;
}

export interface DentalChartVersionView extends DentalChartVersionSummary {
  data: DentalChartData;
  format: string;
}
