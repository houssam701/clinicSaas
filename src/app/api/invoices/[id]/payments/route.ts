import { NextRequest, NextResponse } from "next/server";
import { InvoiceRepository, PaymentRepository } from "@/repository/invoice-repository";
import { CreatePaymentSchema } from "@/types/invoices";
import { authenticateForModule, UUID_REGEX, canAccessClinic } from "@/services";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/invoices/[id]/payments
 *
 * Lists all payments recorded against a specific invoice.
 *
 * Auth:          Required
 * Authorization: SuperAdmin, or Admin/Staff with can_view on "Finances"
 *   - Admin/Staff: auto-scoped to their clinic
 *
 * Responses:
 *   200  { data: PaymentModel[], meta: PaginationMeta }
 *   400  Invalid UUID
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Invoice not found
 */
export async function GET(_request: NextRequest, context: RouteContext) {
  const { session, error } = await authenticateForModule("Finances", "can_view");
  if (error) return error;

  const caller = session.user;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid invoice ID format" }, { status: 400 });
  }

  // Verify invoice exists and caller can access it
  const invoice = await InvoiceRepository.findById(id);
  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const accessError = canAccessClinic(
    caller.role,
    caller.clinic_id,
    invoice.clinic_id,
    "Forbidden: Invoice belongs to a different clinic"
  );
  if (accessError) return accessError;

  const payments = await PaymentRepository.findByInvoice(id);

  return NextResponse.json(
    {
      data: payments,
      meta: { page: 1, limit: payments.length, total_items: payments.length, total_pages: 1 },
    },
    { status: 200 }
  );
}

/**
 * POST /api/invoices/[id]/payments
 *
 * Records a payment against an invoice.
 * Automatically recalculates the invoice status (Unpaid → Partial → Paid).
 * Returns 409 if the payment amount would exceed the remaining balance.
 *
 * Auth:          Required
 * Authorization: SuperAdmin, or Admin/Staff with can_create on "Finances"
 *   - Admin/Staff: auto-scoped to their clinic
 *
 * Body: CreatePaymentSchema fields (invoice_id and clinic_id are taken from the route / session)
 *
 * Responses:
 *   201  { data: PaymentModel }
 *   400  Invalid UUID / JSON
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Invoice not found
 *   409  Payment amount exceeds remaining balance
 *   422  Validation error
 */
export async function POST(request: NextRequest, context: RouteContext) {
  const { session, error } = await authenticateForModule("Finances", "can_create");
  if (error) return error;

  const caller = session.user;

  const { id: invoiceId } = await context.params;
  if (!UUID_REGEX.test(invoiceId)) {
    return NextResponse.json({ error: "Invalid invoice ID format" }, { status: 400 });
  }

  // Verify invoice exists
  const invoice = await InvoiceRepository.findById(invoiceId);
  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const accessError = canAccessClinic(
    caller.role,
    caller.clinic_id,
    invoice.clinic_id,
    "Forbidden: Invoice belongs to a different clinic"
  );
  if (accessError) return accessError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  // Inject route-derived fields — callers cannot override these
  const enriched = {
    ...(body as Record<string, unknown>),
    invoice_id: invoiceId,
    clinic_id:  invoice.clinic_id,
  };

  const parsed = CreatePaymentSchema.safeParse(enriched);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 }
    );
  }

  // Persist payment atomically — the check and insert run in one transaction
  // to prevent concurrent requests from both slipping through the balance check.
  let payment;
  try {
    payment = await PaymentRepository.createPaymentAtomic(
      parsed.data,
      Number(invoice.total_amount)
    );
  } catch (err: unknown) {
    const cause = (err as { cause?: { code?: string; remaining?: number } }).cause;
    if (cause?.code === "OVERPAYMENT") {
      const remaining = cause.remaining ?? 0;
      return NextResponse.json(
        { error: `Payment amount (${parsed.data.amount}) exceeds remaining balance (${remaining.toFixed(2)})` },
        { status: 409 }
      );
    }
    throw err;
  }

  // Recalculate invoice status
  await InvoiceRepository.recalculateStatus(invoiceId);

  return NextResponse.json({ data: payment }, { status: 201 });
}
