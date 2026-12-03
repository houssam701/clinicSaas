import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/services";
import { BillingRepository } from "@/repository/billing-repository";
import { ClinicRepository } from "@/repository/clinic-repository";
import { ENDING_SOON_DAYS } from "@/config/subscriptions";
import { platformToday, subscriptionStatus, type SubscriptionState } from "@/lib/subscription";
import { addDays } from "@/lib/time-zone";
import { fromCents, toCents } from "@/lib/money";
import { BillingQuerySchema, type BillingResponse } from "@/types/billing";
import type { ClinicType } from "@/types/clinics";
import { UserRole } from "@/types/users";

/** How many of the latest payments the page lists. */
const RECENT_PAYMENTS = 8;

/**
 * GET /api/platform/billing
 *
 * Every clinic's subscription in one place (paid outside the platform):
 * clinics per state, money received this month per currency, one page of
 * clinics (filtered by state, searched by name) with their latest payment,
 * and the latest payments across clinics.
 *
 * Auth:          Required
 * Authorization: SuperAdmin only
 *
 * Query Params:
 *   status?: all (default) | ending_soon | expired | trial | active | none
 *   search?: clinic name
 *   page?, limit?
 *
 * Responses:
 *   200  BillingResponse
 *   400  Invalid query
 *   401  Unauthorized
 *   403  Forbidden
 */
export async function GET(request: NextRequest) {
  const { error } = await authenticate([UserRole.SuperAdmin]);
  if (error) return error;

  const sp = request.nextUrl.searchParams;
  const parsed = BillingQuerySchema.safeParse({
    status: sp.get("status") ?? undefined,
    search: sp.get("search") ?? undefined,
    page: sp.get("page") ?? undefined,
    limit: sp.get("limit") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query parameters", details: parsed.error.flatten() }, { status: 400 });
  }

  const today = platformToday();
  const soon = addDays(today, ENDING_SOON_DAYS);
  const monthStart = `${today.slice(0, 8)}01`;

  const [page, dates, received, recent] = await Promise.all([
    BillingRepository.clinicsPage(parsed.data, today, soon),
    ClinicRepository.subscriptionDates(),
    BillingRepository.receivedSince(monthStart),
    BillingRepository.recentPayments(RECENT_PAYMENTS),
  ]);
  const last = await BillingRepository.lastPayments(page.data.map((c) => c.id));

  // Counts over every clinic (one small row each)
  const counts: BillingResponse["counts"] = { trial: 0, active: 0, expired: 0, none: 0, ending_soon: 0 };
  for (const clinic of dates) {
    const status = subscriptionStatus(clinic, today);
    counts[status.state as SubscriptionState]++;
    if (status.endingSoon) counts.ending_soon++;
  }

  const body: BillingResponse = {
    counts,
    received_this_month: received
      .map((r) => ({ currency: r.currency as string, amount: fromCents(toCents(String(r.amount ?? "0"))), payments: r.payments }))
      .sort((a, b) => a.currency.localeCompare(b.currency)),
    clinics: page.data.map((c) => {
      const p = last.get(c.id);
      return {
        id: c.id,
        name: c.name,
        clinic_type: c.clinic_type as ClinicType,
        currency: c.currency,
        trial_ends_at: c.trial_ends_at,
        paid_until: c.paid_until,
        status: subscriptionStatus(c, today),
        last_payment: p ? { amount: String(p.amount), currency: p.currency, paid_on: p.paid_on, months: p.months } : null,
      };
    }),
    total: page.total,
    page: parsed.data.page,
    limit: parsed.data.limit,
    recent_payments: recent.map((p) => {
      const clinic = (p as unknown as { clinic: { id: string; name: string } | null }).clinic;
      return { id: p.id, clinic, amount: String(p.amount), currency: p.currency, months: p.months, paid_on: p.paid_on, method: p.method };
    }),
  };
  return NextResponse.json(body, { status: 200, headers: { "Cache-Control": "no-store" } });
}
