import { NextRequest, NextResponse } from "next/server";
import { ActivityRepository } from "@/repository/activity-repository";
import { ActivityQuerySchema } from "@/types/activity";
import { UserRole } from "@/types/users";
import { authenticateForModule } from "@/services";

/**
 * GET /api/activity?category=&search=&page=&limit=&clinic_id=
 *
 * The activity log, newest first: who did what (money, access, settings,
 * deletions, security). Read-only: nothing can edit or delete entries.
 *
 * Auth:          Required
 * Authorization: Admin (role) with can_view on "Activity" (own clinic), or the
 *                SuperAdmin (every clinic, or ?clinic_id=)
 *
 * Responses:
 *   200  { entries: ActivityEntry[], total, page, limit }
 *   400  Invalid query parameters
 *   401  Unauthorized
 *   403  Forbidden
 */
export async function GET(request: NextRequest) {
  const { session, error } = await authenticateForModule("Activity", "can_view");
  if (error) return error;

  const parsed = ActivityQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query parameters", details: parsed.error.flatten() }, { status: 400 });
  }
  const { category, search, page, limit, clinic_id } = parsed.data;

  let clinicId: string | undefined;
  if (session.user.role === UserRole.SuperAdmin) {
    clinicId = clinic_id;
  } else if (session.user.role === UserRole.Admin && session.user.clinic_id) {
    clinicId = session.user.clinic_id; // never another clinic's log
  } else {
    return NextResponse.json({ error: "Forbidden: Only clinic admins can see the activity log" }, { status: 403 });
  }

  const result = await ActivityRepository.findPage({ clinicId, category, search, page, limit });
  return NextResponse.json({ entries: result.data, total: result.total, page, limit }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
