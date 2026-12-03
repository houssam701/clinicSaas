import { NextRequest, NextResponse } from "next/server";
import { authenticate, isValidUuid } from "@/services";
import { actorFrom, recordActivity } from "@/services/activity";
import { ClinicRepository } from "@/repository/clinic-repository";
import { SubscriptionRepository } from "@/repository/subscription-repository";
import { formatMoney, toCents } from "@/lib/money";
import { UserRole } from "@/types/users";

interface RouteContext {
  params: Promise<{ id: string; paymentId: string }>;
}

/**
 * DELETE /api/clinics/[id]/subscription-payments/[paymentId]
 *
 * Removes a payment recorded by mistake. The clinic's paid_until goes back
 * to the latest period end of its other payments (or none). Logged.
 *
 * Auth:          Required
 * Authorization: SuperAdmin only
 *
 * Responses:
 *   200  { message, paid_until: string | null }
 *   400  Invalid id
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Clinic or payment not found
 */
export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { session, error } = await authenticate([UserRole.SuperAdmin]);
  if (error) return error;
  const { id, paymentId } = await context.params;
  if (!isValidUuid(id) || !isValidUuid(paymentId)) {
    return NextResponse.json({ error: "Invalid ID format" }, { status: 400 });
  }

  const [clinic, payment] = await Promise.all([ClinicRepository.findById(id), SubscriptionRepository.findById(paymentId)]);
  if (!clinic || !payment || payment.clinic_id !== id) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }

  const result = await SubscriptionRepository.remove(paymentId, id);
  if (!result) return NextResponse.json({ error: "Payment not found" }, { status: 404 });

  await recordActivity(actorFrom(session), {
    clinicId: id,
    action: "subscription.payment_removed",
    target: { type: "subscription_payment", id: paymentId },
    summary: `Removed a subscription payment of “${clinic.name}”: ${formatMoney(toCents(String(payment.amount)), payment.currency)} for ${payment.months} month${payment.months === 1 ? "" : "s"} (${payment.period_start} – ${payment.period_end}); paid until is now ${result.paidUntil ?? "none"}`,
  });

  return NextResponse.json({ message: "Payment removed", paid_until: result.paidUntil }, { status: 200 });
}
