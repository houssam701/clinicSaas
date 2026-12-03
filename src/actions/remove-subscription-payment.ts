"use server";

import { revalidatePath } from "next/cache";
import { sendApiJson } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";

/**
 * Server Action: removeSubscriptionPaymentAction
 *
 * Removes a subscription payment recorded by mistake, through
 * DELETE /api/clinics/[id]/subscription-payments/[paymentId]. The clinic's
 * "paid until" goes back to its other payments.
 */
export async function removeSubscriptionPaymentAction(clinicId: string, paymentId: string): Promise<{ error?: string }> {
  const response = await sendApiJson(API_PATHS.clinics.subscriptionPayment(clinicId, paymentId), "DELETE");
  if (!response) return { error: "Network error, please try again." };
  if (response.ok) {
    revalidatePath(PATHS.platform.clinics.subscription(clinicId));
    revalidatePath(PATHS.platform.dashboard);
    return {};
  }
  const data: { error?: string } = await response.json().catch(() => ({}));
  return { error: data.error ?? "Could not remove the payment. Please try again." };
}
