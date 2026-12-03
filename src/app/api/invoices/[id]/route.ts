import { NextRequest, NextResponse } from "next/server";
import { InvoiceRepository, PaymentRepository } from "@/repository/invoice-repository";
import { UpdateInvoiceSchema } from "@/types/invoices";
import { authenticateForModule, UUID_REGEX, canAccessClinic } from "@/services";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/invoices/[id]
 *
 * Returns a single invoice with its payments and computed balance_due.
 *
 * Auth:          Required
 * Authorization: SuperAdmin, or Admin/Staff with can_view on "Finances"
 *   - Admin/Staff: auto-scoped to their clinic
 *
 * Responses:
 *   200  { data: InvoiceWithPayments }
 *   400  Invalid UUID
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Not found
 */
export async function GET(_request: NextRequest, context: RouteContext) {
  const { session, error } = await authenticateForModule("Finances", "can_view");
  if (error) return error;

  const caller = session.user;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid invoice ID format" }, { status: 400 });
  }

  const invoice = await InvoiceRepository.findByIdWithPayments(id);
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

  return NextResponse.json({ data: invoice }, { status: 200 });
}

/**
 * PATCH /api/invoices/[id]
 *
 * Partially updates an invoice.
 *
 * Auth:          Required
 * Authorization: SuperAdmin, or Admin/Staff with can_edit on "Finances"
 *   - Admin/Staff: auto-scoped to their clinic
 *
 * Responses:
 *   200  { data: InvoiceModel }
 *   400  Invalid UUID / JSON
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Not found
 *   422  Validation error
 */
export async function PATCH(request: NextRequest, context: RouteContext) {
  const { session, error } = await authenticateForModule("Finances", "can_edit");
  if (error) return error;

  const caller = session.user;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid invoice ID format" }, { status: 400 });
  }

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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = UpdateInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 422 }
    );
  }

  const updated = await InvoiceRepository.updateInvoice(id, parsed.data);
  return NextResponse.json({ data: updated }, { status: 200 });
}

/**
 * DELETE /api/invoices/[id]
 *
 * Soft-deletes an invoice (sets deleted_at).
 * Only allowed when no payments are recorded against it.
 *
 * Auth:          Required
 * Authorization: SuperAdmin, or Admin/Staff with can_delete on "Finances"
 *   - Admin/Staff: auto-scoped to their clinic
 *
 * Responses:
 *   204  (no body)
 *   400  Invalid UUID
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Not found
 *   409  Invoice has recorded payments and cannot be deleted
 */
export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { session, error } = await authenticateForModule("Finances", "can_delete");
  if (error) return error;

  const caller = session.user;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid invoice ID format" }, { status: 400 });
  }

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

  // Guard: refuse deletion when payments have been recorded against this invoice
  const payments = await PaymentRepository.findByInvoice(id);
  if (payments.length > 0) {
    return NextResponse.json(
      { error: "Cannot delete an invoice that has recorded payments" },
      { status: 409 }
    );
  }

  await InvoiceRepository.deleteInvoice(id);
  return new NextResponse(null, { status: 204 });
}
