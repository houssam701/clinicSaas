import { z } from "../lib/zod";
import type { FieldOutputTypes } from "../prisma/generated/contract";
import { PaginationQuerySchema } from "./pagination";
import { AmountSchema } from "./invoices";
import { CurrencySchema } from "./clinics";
import { MAX_PAYMENT_MONTHS, SUBSCRIPTION_PAYMENTS_PAGE_SIZE, SUBSCRIPTION_PAYMENT_METHODS } from "../config/subscriptions";
import { platformToday } from "../lib/subscription";
import type { SubscriptionStatus } from "../lib/subscription";

export type SubscriptionPaymentModel = FieldOutputTypes["public"]["SubscriptionPayment"];

/** POST /api/clinics/[id]/subscription-payments: money received outside the platform. */
export const RecordSubscriptionPaymentSchema = z.object({
  amount: AmountSchema,
  currency: CurrencySchema,
  months: z
    .number({ error: "Choose how many months it pays for." })
    .int()
    .min(1, "Choose at least 1 month.")
    .max(MAX_PAYMENT_MONTHS, `At most ${MAX_PAYMENT_MONTHS} months per payment.`),
  paid_on: z.iso
    .date({ error: "Use a date like 2026-11-25." })
    .refine((d) => d <= platformToday(), "The payment date cannot be in the future."),
  method: z.enum(SUBSCRIPTION_PAYMENT_METHODS, { error: "Choose how it was paid." }),
  note: z.string().trim().max(500, "Keep the note under 500 characters.").optional(),
});

export type RecordSubscriptionPaymentInput = z.infer<typeof RecordSubscriptionPaymentSchema>;

export const ListSubscriptionPaymentsQuerySchema = PaginationQuerySchema.extend({
  limit: z.coerce.number().int().min(1).max(100).default(SUBSCRIPTION_PAYMENTS_PAGE_SIZE),
});

/** GET /api/clinics/[id]/subscription-payments */
export interface ClinicSubscriptionResponse {
  clinic: { id: string; name: string; currency: string; trial_ends_at: string | null; paid_until: string | null };
  status: SubscriptionStatus;
  payments: SubscriptionPaymentModel[];
  total: number;
  page: number;
  limit: number;
}
