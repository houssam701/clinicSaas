import { NextRequest, NextResponse } from "next/server";
import { authorizeDentalChart } from "@/services/dental-chart-access";
import { DentalChartRepository } from "@/repository/dental-chart-repository";
import { UUID_REGEX } from "@/services/api-guard";

interface RouteContext {
  params: Promise<{ id: string; versionId: string }>;
}

/**
 * GET /api/patients/[id]/dental-chart/versions/[versionId]
 *
 * One past save of the chart, with its data (to show the mouth as it was).
 *
 * Auth:          Required
 * Authorization: can_view on "Patients" (own clinic); dentistry clinics only
 *
 * Responses:
 *   200  { version: DentalChartVersionView }
 *   400  Invalid ID
 *   401 / 403
 *   404  Not found (or another patient's)
 */
export async function GET(_request: NextRequest, context: RouteContext) {
  const { id, versionId } = await context.params;
  const { error } = await authorizeDentalChart(id, "can_view");
  if (error) return error;
  if (!UUID_REGEX.test(versionId)) return NextResponse.json({ error: "Invalid version ID format" }, { status: 400 });

  const chart = await DentalChartRepository.findByPatient(id);
  const version = chart ? await DentalChartRepository.findVersion(chart.id, versionId) : null;
  if (!version) return NextResponse.json({ error: "Version not found" }, { status: 404 });
  return NextResponse.json({ version }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
