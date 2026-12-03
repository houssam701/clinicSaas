"use server";

import { revalidatePath } from "next/cache";
import { sendApiJson } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import type { DentalChartData, DentalChartView } from "@/types/dental-chart";

export type SaveDentalChartResult =
  | { ok: true; chart: DentalChartView }
  | { ok: false; conflict: { updated_at: string | null; updated_by_name: string | null }; error: string }
  | { ok: false; conflict?: undefined; error: string };

/**
 * Server Action: saveDentalChartAction
 *
 * Saves the chart through PUT /api/patients/[id]/dental-chart. Returns the
 * saved chart, a conflict (someone saved after the user opened it), or an error.
 */
export async function saveDentalChartAction(
  patientId: string,
  input: { data: DentalChartData; format: string; appointment_id: string | null; expected_updated_at: string | null }
): Promise<SaveDentalChartResult> {
  const response = await sendApiJson(API_PATHS.patients.dentalChart(patientId), "PUT", input);
  if (!response) return { ok: false, error: "Network error — the chart was not saved. Please try again." };

  const body: { chart?: DentalChartView; error?: string; conflict?: { updated_at: string | null; updated_by_name: string | null } } =
    await response.json().catch(() => ({}));
  if (response.ok && body.chart) {
    revalidatePath(PATHS.patients.dentalChart(patientId));
    return { ok: true, chart: body.chart };
  }
  if (response.status === 409 && body.conflict) {
    return { ok: false, conflict: body.conflict, error: body.error ?? "Someone else saved this chart after you opened it." };
  }
  if (response.status === 401) return { ok: false, error: "Your session has expired. Sign in again; the chart was not saved." };
  if (response.status === 403) return { ok: false, error: "You can view this chart but not change it." };
  if (response.status === 413) return { ok: false, error: "This chart is too large to save." };
  return { ok: false, error: body.error ?? "The chart was not saved. Please try again." };
}
