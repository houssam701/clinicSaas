"use server";

import { revalidatePath } from "next/cache";
import { sendApiJson } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { toFormState } from "@/lib/patient-form";
import { readLimitGb, type StorageLimitFormState } from "@/lib/subscription-form";

/**
 * Server Action: updateStorageLimitAction
 *
 * The SuperAdmin sets a clinic's file storage limit (typed in GB, empty = no
 * limit), through PATCH /api/clinics/[id] { storage_limit_mb }.
 */
export async function updateStorageLimitAction(clinicId: string, _prev: StorageLimitFormState, formData: FormData): Promise<StorageLimitFormState> {
  const limitMb = readLimitGb(formData);
  if (limitMb === undefined) return { fieldErrors: { storage_limit_mb: ["Enter the limit in GB, like 5 or 0.5, or leave it empty for no limit."] } };

  const response = await sendApiJson(API_PATHS.clinics.detail(clinicId), "PATCH", { storage_limit_mb: limitMb });
  if (response?.ok) {
    revalidatePath(PATHS.platform.storage());
    revalidatePath(PATHS.platform.dashboard);
    return { success: "Saved" };
  }
  return toFormState<"storage_limit_mb">(response, "This clinic no longer exists.");
}
