"use server";

import { revalidatePath } from "next/cache";
import { sendApiJson } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { toFormState } from "@/lib/patient-form";
import { readPaymentForm, type PaymentFormField, type PaymentFormState } from "@/lib/subscription-form";

/**
 * Server Action: recordSubscriptionPaymentAction
 *
 * The SuperAdmin records money a clinic paid outside the platform, through
 * POST /api/clinics/[id]/subscription-payments (bound to the clinic id).
 * The clinic's "paid until" moves forward; the page shows the new state.
 */
export async function recordSubscriptionPaymentAction(
  clinicId: string,
  _prev: PaymentFormState,
  formData: FormData
): Promise<PaymentFormState> {
  const response = await sendApiJson(API_PATHS.clinics.subscriptionPayments(clinicId), "POST", readPaymentForm(formData));
  if (response?.ok) {
    const { paid_until }: { paid_until: string } = await response.json();
    revalidatePath(PATHS.platform.clinics.subscription(clinicId));
    revalidatePath(PATHS.platform.dashboard);
    return { success: `Payment recorded. Paid until ${paid_until}.` };
  }
  return toFormState<PaymentFormField>(response, "This clinic no longer exists.");
}
