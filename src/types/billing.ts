import { z } from "../lib/zod";
import { PaginationQuerySchema } from "./pagination";
import type { ClinicType } from "./clinics";
import type { SubscriptionState, SubscriptionStatus } from "../lib/subscription";

/** The tabs of the Billing page: a subscription state, or "ending_soon" (trial or paid, ending within a week). */
export const BILLING_FILTERS = ["all", "ending_soon", "expired", "trial", "active", "none"] as const;
export type BillingFilter = (typeof BILLING_FILTERS)[number];

/** GET /api/platform/billing */
export const BillingQuerySchema = PaginationQuerySchema.extend({
  status: z.enum(BILLING_FILTERS).default("all"),
  search: z.string().trim().min(1).max(100).optional(),
});

export interface BillingClinicRow {
  id: string;
  name: string;
  clinic_type: ClinicType;
  currency: string;
  trial_ends_at: string | null;
  paid_until: string | null;
  status: SubscriptionStatus;
  /** The clinic's latest payment (by date received), or null */
  last_payment: { amount: string; currency: string; paid_on: string; months: number } | null;
}

export interface BillingRecentPayment {
  id: string;
  clinic: { id: string; name: string } | null;
  amount: string;
  currency: string;
  months: number;
  paid_on: string;
  method: string;
}

export interface BillingResponse {
  /** Clinics in each state today, and how many end within a week */
  counts: Record<SubscriptionState, number> & { ending_soon: number };
  /** Money received since the 1st of this month (UTC), per currency */
  received_this_month: { currency: string; amount: string; payments: number }[];
  clinics: BillingClinicRow[];
  total: number;
  page: number;
  limit: number;
  /** The latest payments recorded across all clinics */
  recent_payments: BillingRecentPayment[];
}
