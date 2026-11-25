import type { FormState } from "./patient-form";

/**
 * Shared helpers for the SuperAdmin's subscription and storage forms. Kept
 * out of the "use server" action files: every export there becomes an
 * action the browser can call.
 */

export type PaymentFormField = "amount" | "currency" | "months" | "paid_on" | "method" | "note";
export type PaymentFormState = FormState<PaymentFormField> & { success?: string };

export type TrialFormState = FormState<"trial_ends_at"> & { success?: string };

export type StorageLimitFormState = FormState<"storage_limit_mb"> & { success?: string };

const text = (formData: FormData, name: string) => ((formData.get(name) as string | null) ?? "").trim();

/** The payment form, as the API expects it. */
export function readPaymentForm(formData: FormData) {
  return {
    amount: text(formData, "amount"),
    currency: text(formData, "currency"),
    months: Number(text(formData, "months")),
    paid_on: text(formData, "paid_on"),
    method: text(formData, "method"),
    note: text(formData, "note") || undefined,
  };
}

/**
 * A storage limit typed in GB ("5", "0.5", "" = no limit) as whole MB, or
 * undefined when it is not a number (the form shows an error).
 */
export function readLimitGb(formData: FormData): number | null | undefined {
  const raw = text(formData, "limit_gb").replace(",", ".");
  if (raw === "") return null;
  const gb = Number(raw);
  if (!Number.isFinite(gb) || gb < 0) return undefined;
  return Math.round(gb * 1024);
}
