import { NextRequest, NextResponse } from "next/server";
import { authenticate, isValidUuid } from "@/services";
import { actorFrom, recordActivity } from "@/services/activity";
import { ClinicRepository } from "@/repository/clinic-repository";
import { SubscriptionRepository } from "@/repository/subscription-repository";
import { ListSubscriptionPaymentsQuerySchema, RecordSubscriptionPaymentSchema } from "@/types/subscriptions";
import type { ClinicSubscriptionResponse } from "@/types/subscriptions";
import { nextPeriod, platformToday, subscriptionStatus } from "@/lib/subscription";
import { formatMoney, toCents } from "@/lib/money";
import { UserRole } from "@/types/users";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** The clinic, or the error to send (SuperAdmin only, valid id, clinic exists). */
async function loadClinic(context: RouteContext) {
  const { session, error } = await authenticate([UserRole.SuperAdmin]);
  if (error) return { error };
  const { id } = await context.params;
  if (!isValidUuid(id)) return { error: NextResponse.json({ error: "Invalid clinic ID format" }, { status: 400 }) };
  const clinic = await ClinicRepository.findById(id);
  if (!clinic) return { error: NextResponse.json({ error: "Clinic not found" }, { status: 404 }) };
  return { session, clinic };
}

/**
 * GET /api/clinics/[id]/subscription-payments
 *
 * A clinic's subscription: its status today (trial, active, expired, none)
 * and the payments recorded for it, newest period first.
 *
 * Auth:          Required
 * Authorization: SuperAdmin only
 *
 * Query Params:  page?, limit? (1–100, default 12)
 *
 * Responses:
 *   200  ClinicSubscriptionResponse { clinic, status, payments, total, page, limit }
 *   400  Invalid id or query
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Clinic not found
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const loaded = await loadClinic(context);
  if ("error" in loaded) return loaded.error;
  const { clinic } = loaded;

  const sp = request.nextUrl.searchParams;
  const parsed = ListSubscriptionPaymentsQuerySchema.safeParse({ page: sp.get("page") ?? undefined, limit: sp.get("limit") ?? undefined });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query parameters", details: parsed.error.flatten() }, { status: 400 });
  }

  const page = await SubscriptionRepository.findPage(clinic.id, parsed.data);
  const body: ClinicSubscriptionResponse = {
    clinic: { id: clinic.id, name: clinic.name, currency: clinic.currency, trial_ends_at: clinic.trial_ends_at, paid_until: clinic.paid_until },
    status: subscriptionStatus(clinic, platformToday()),
    payments: page.data,
    total: page.total,
    page: parsed.data.page,
    limit: parsed.data.limit,
  };
  return NextResponse.json(body, { status: 200, headers: { "Cache-Control": "no-store" } });
}

/**
 * POST /api/clinics/[id]/subscription-payments
 *
 * Records money received outside the platform. The payment covers `months`
 * from the day after the current paid period (or from today when nothing is
 * paid ahead), and the clinic's paid_until moves to its last day.
 *
 * Auth:          Required
 * Authorization: SuperAdmin only
 * Body:          { amount, currency, months (1–36), paid_on (YYYY-MM-DD, not in the future), method, note? }
 *
 * Responses:
 *   201  { payment: SubscriptionPaymentModel, paid_until }
 *   400  Invalid id or JSON
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Clinic not found
 *   422  Validation error
 */
export async function POST(request: NextRequest, context: RouteContext) {
  const loaded = await loadClinic(context);
  if ("error" in loaded) return loaded.error;
  const { session, clinic } = loaded;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = RecordSubscriptionPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
  }

  const { amount, currency, months, paid_on, method, note } = parsed.data;
  const period = nextPeriod(clinic.paid_until, platformToday(), months);
  const payment = await SubscriptionRepository.record({
    clinic_id: clinic.id,
    amount,
    currency,
    months,
    paid_on,
    method,
    note: note || null,
    period_start: period.start,
    period_end: period.end,
    recorded_by_id: session.user.id,
  });

  await recordActivity(actorFrom(session), {
    clinicId: clinic.id,
    action: "subscription.payment_recorded",
    target: { type: "subscription_payment", id: payment.id },
    summary: `Recorded a subscription payment for “${clinic.name}”: ${formatMoney(toCents(amount), currency)} (${method}) for ${months} month${months === 1 ? "" : "s"}, paid until ${period.end}`,
  });

  return NextResponse.json({ payment, paid_until: period.end }, { status: 201 });
}
