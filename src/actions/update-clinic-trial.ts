"use server";

import { revalidatePath } from "next/cache";
import { sendApiJson } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { toFormState } from "@/lib/patient-form";
import type { TrialFormState } from "@/lib/subscription-form";

/**
 * Server Action: updateClinicTrialAction
 *
 * The SuperAdmin sets (or clears) the last day of a clinic's free trial,
 * through PATCH /api/clinics/[id] { trial_ends_at }.
 */
export async function updateClinicTrialAction(clinicId: string, _prev: TrialFormState, formData: FormData): Promise<TrialFormState> {
  const value = ((formData.get("trial_ends_at") as string | null) ?? "").trim();
  const response = await sendApiJson(API_PATHS.clinics.detail(clinicId), "PATCH", { trial_ends_at: value || null });
  if (response?.ok) {
    revalidatePath(PATHS.platform.clinics.subscription(clinicId));
    revalidatePath(PATHS.platform.dashboard);
    return { success: value ? `Trial ends on ${value}.` : "Trial removed." };
  }
  return toFormState<"trial_ends_at">(response, "This clinic no longer exists.");
}
