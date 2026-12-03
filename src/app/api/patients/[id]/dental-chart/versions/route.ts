import { NextRequest, NextResponse } from "next/server";
import { authorizeDentalChart } from "@/services/dental-chart-access";
import { DentalChartRepository } from "@/repository/dental-chart-repository";
import { ListDentalChartVersionsQuerySchema } from "@/types/dental-chart";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/patients/[id]/dental-chart/versions?page=&limit=
 *
 * The chart's history: one entry per save, newest first (who, when, and the
 * visit it was saved during). Paginated.
 *
 * Auth:          Required
 * Authorization: can_view on "Patients" (own clinic); dentistry clinics only
 *
 * Responses:
 *   200  { versions: DentalChartVersionSummary[], total, page, limit }
 *   400  Invalid query
 *   401 / 403 / 404
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const { error } = await authorizeDentalChart(id, "can_view");
  if (error) return error;

  const parsed = ListDentalChartVersionsQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query parameters", details: parsed.error.flatten() }, { status: 400 });
  }
  const { page, limit } = parsed.data;
  const chart = await DentalChartRepository.findByPatient(id);
  if (!chart) return NextResponse.json({ versions: [], total: 0, page, limit }, { status: 200 });

  const result = await DentalChartRepository.versionsPage(chart.id, page, limit);
  return NextResponse.json({ versions: result.data, total: result.total, page, limit }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
