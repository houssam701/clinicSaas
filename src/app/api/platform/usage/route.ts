import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/services";
import { clinicUsageRows } from "@/services/clinic-usage";
import { pageOffset } from "@/types/pagination";
import { UsageQuerySchema, type UsageResponse } from "@/types/usage";
import { UserRole } from "@/types/users";

/**
 * GET /api/platform/usage
 *
 * Is each clinic using BienSync? Per clinic: its state (active, quiet,
 * never_used), last sign-in, patients and appointments added recently, and
 * its subscription; counts per state. Least recently active first.
 *
 * Auth:          Required
 * Authorization: SuperAdmin only
 *
 * Query Params:
 *   status?: all (default) | quiet | never_used | active
 *   search?: clinic name (every word must match)
 *   page?, limit?
 *
 * Responses:
 *   200  UsageResponse { counts, clinics, total, page, limit }
 *   400  Invalid query
 *   401  Unauthorized
 *   403  Forbidden
 */
export async function GET(request: NextRequest) {
  const { error } = await authenticate([UserRole.SuperAdmin]);
  if (error) return error;

  const sp = request.nextUrl.searchParams;
  const parsed = UsageQuerySchema.safeParse({
    status: sp.get("status") ?? undefined,
    search: sp.get("search") ?? undefined,
    page: sp.get("page") ?? undefined,
    limit: sp.get("limit") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query parameters", details: parsed.error.flatten() }, { status: 400 });
  }
  const { status, search, page, limit } = parsed.data;

  const all = await clinicUsageRows();
  const counts: UsageResponse["counts"] = { active: 0, quiet: 0, never_used: 0 };
  for (const row of all) counts[row.health.state]++;

  const words = (search ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const matching = all.filter(
    (r) => (status === "all" || r.health.state === status) && words.every((w) => r.name.toLowerCase().includes(w))
  );

  const offset = pageOffset({ page, limit });
  const body: UsageResponse = { counts, clinics: matching.slice(offset, offset + limit), total: matching.length, page, limit };
  return NextResponse.json(body, { status: 200, headers: { "Cache-Control": "no-store" } });
}
