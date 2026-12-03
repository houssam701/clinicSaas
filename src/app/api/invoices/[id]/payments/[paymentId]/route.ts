import { NextRequest, NextResponse } from "next/server";
import { actorFrom, moneyText, recordActivity, treatmentText } from "@/services/activity";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/types/invoices";
import { InvoiceRepository } from "@/repository/invoice-repository";
import { UUID_REGEX } from "@/services/api-guard";
import { authorizeInvoice } from "@/services/invoice-rules";

interface RouteContext {
  params: Promise<{ id: string; paymentId: string }>;
}

/**
 * DELETE /api/invoices/[id]/payments/[paymentId]
 *
 * Removes a payment recorded by mistake (soft delete: kept for audit) and
 * updates the invoice's status.
 *
 * Auth:          Required
 * Authorization: SuperAdmin, or Admin/Staff with can_delete on "Finances" (own clinic)
 *
 * Responses:
 *   200  { status: InvoiceStatus }
 *   400  Invalid UUID(s)
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Invoice or payment not found
 */
export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { id, paymentId } = await context.params;
  const { session, invoice, error } = await authorizeInvoice(id, "can_delete");
  if (error) return error;

  if (!UUID_REGEX.test(paymentId)) {
    return NextResponse.json({ error: "Invalid payment ID format" }, { status: 400 });
  }
  const payment = await InvoiceRepository.findPayment(id, paymentId);
  if (!payment) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }

  const status = await InvoiceRepository.removePayment(id, paymentId);
  if (!status) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  await recordActivity(actorFrom(session), {
    clinicId: invoice.clinic_id,
    action: "payment.removed",
    target: { type: "payment", id: paymentId },
    summary: `Removed a payment of ${await moneyText(invoice.clinic_id, payment.amount)} (${PAYMENT_METHOD_LABELS[payment.payment_method as PaymentMethod] ?? payment.payment_method}, ${payment.payment_date.slice(0, 10)}) from ${treatmentText(invoice)}`,
  });
  return NextResponse.json({ status }, { status: 200 });
}
