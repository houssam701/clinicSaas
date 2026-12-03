import { NextRequest, NextResponse } from "next/server";
import { authorizeDentalChart } from "@/services/dental-chart-access";
import { DentalChartRepository } from "@/repository/dental-chart-repository";
import { InvoiceRepository } from "@/repository/invoice-repository";
import { DENTAL_CHART_MAX_BYTES, SaveDentalChartSchema } from "@/types/dental-chart";
import { actorFrom, appointmentText, nameOf, recordActivity } from "@/services/activity";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/patients/[id]/dental-chart
 *
 * The patient's dental chart as it is now, or null before the first save.
 *
 * Auth:          Required
 * Authorization: SuperAdmin, or Admin/Staff with can_view on "Patients" (own
 *                clinic); dentistry clinics only
 *
 * Responses:
 *   200  { chart: DentalChartView | null }
 *   400  Invalid patient ID
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Patient not found, or not a dentistry clinic
 */
export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const { error } = await authorizeDentalChart(id, "can_view");
  if (error) return error;
  const chart = await DentalChartRepository.findByPatient(id);
  return NextResponse.json({ chart }, { status: 200, headers: { "Cache-Control": "no-store" } });
}

/**
 * PUT /api/patients/[id]/dental-chart
 *
 * Saves the chart and adds a snapshot to its history (optionally tied to a
 * visit). Refused with 409 when someone else saved since the user opened it
 * (`expected_updated_at`), so nobody's work is silently overwritten.
 *
 * Auth:          Required
 * Authorization: SuperAdmin, or Admin/Staff with can_edit on "Patients" (own
 *                clinic); dentistry clinics only
 * Body:          { data: { status, plan? }, format, appointment_id?, expected_updated_at }
 *
 * Responses:
 *   200  { chart: DentalChartView }
 *   400  Malformed JSON
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Patient not found, or not a dentistry clinic
 *   409  Changed by someone else since it was opened ({ error, conflict })
 *   413  Chart too large
 *   422  Validation error (incl. a visit that is not this patient's)
 */
export async function PUT(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const { session, patient, error } = await authorizeDentalChart(id, "can_edit");
  if (error) return error;

  const text = await request.text();
  if (text.length > DENTAL_CHART_MAX_BYTES + 2_000) {
    return NextResponse.json({ error: "This chart is too large to save." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }
  const parsed = SaveDentalChartSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 422 });
  }
  if (JSON.stringify(parsed.data.data).length > DENTAL_CHART_MAX_BYTES) {
    return NextResponse.json({ error: "This chart is too large to save." }, { status: 413 });
  }

  const appointmentId = parsed.data.appointment_id ?? null;
  if (appointmentId && !(await InvoiceRepository.appointmentMatches(appointmentId, patient.clinic_id, patient.id))) {
    return NextResponse.json(
      { error: "Validation failed", details: { fieldErrors: { appointment_id: ["This visit is not this patient's."] } } },
      { status: 422 }
    );
  }

  const actor = actorFrom(session);
  const result = await DentalChartRepository.save({
    clinicId: patient.clinic_id,
    patientId: patient.id,
    data: parsed.data.data,
    format: parsed.data.format,
    appointmentId,
    actor: { id: actor.id, name: actor.name },
    expectedUpdatedAt: parsed.data.expected_updated_at,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: "Someone else saved this chart after you opened it.", conflict: result.conflict },
      { status: 409 }
    );
  }

  let visit = "";
  if (appointmentId) {
    const { AppointmentRepository } = await import("@/repository/appointment-repository");
    const appt = await AppointmentRepository.findById(appointmentId);
    if (appt) visit = ` during the visit of ${await appointmentText(appt)}`;
  }
  await recordActivity(actor, {
    clinicId: patient.clinic_id,
    action: "dental_chart.saved",
    target: { type: "patient", id: patient.id },
    summary: `${result.created ? "Started" : "Updated"} the dental chart of ${nameOf(patient)}${visit}`,
  });
  return NextResponse.json({ chart: result.chart }, { status: 200 });
}
