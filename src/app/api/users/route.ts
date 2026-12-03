import { NextRequest, NextResponse } from "next/server";
import { actorFrom, nameOf, recordActivity } from "@/services/activity";
import { hashPassword } from "@/lib/password";
import { auth } from "../../../lib/auth";
import { UserRepository } from "../../../repository/user-repository";
import { ClinicRepository } from "../../../repository/clinic-repository";
import { isUniqueViolation } from "../../../lib/db-errors";
import { CreateUserSchema, ListUsersQuerySchema, UserRole } from "../../../types/users";
import { can, fullGrid, idsBelow, saveGrid } from "../../../services/access";

/**
 * GET /api/users
 *
 * Lists users according to role permissions and tenant boundary:
 *   - SuperAdmin: Returns all users across all clinics, excluding the calling SuperAdmin. Can optionally filter by ?clinic_id=... and ?role=...
 *   - Admin: Strictly scoped to their own clinic, excluding themselves. Returns Staff if they have
 *            can_view on "Staff", Admins if they have can_view on "Admins"; ?role= narrows to one.
 *   - Staff: Forbidden (403).
 *
 * Auth:          Required
 * Authorization: SuperAdmin or Admin
 *
 * Query Params:
 *   page?:      number (min 1, default 1)
 *   limit?:     number (min 1, max 200, default 20)
 *   clinic_id?: string (UUID — SuperAdmin only)
 *   role?:      "SuperAdmin" | "Admin" | "Staff" (SuperAdmin only)
 *
 * Responses:
 *   200  { users: PublicUser[], total: number, page: number, limit: number,
 *          manageable_ids?: string[] }  (Admin only: the listed users below them, whom they may manage)
 *   400  Invalid query parameters
 *   401  Not authenticated
 *   403  Forbidden
 */
export async function GET(request: NextRequest) {
  // 1. Auth guard
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const callerRole = session.user.role;
  if (callerRole !== UserRole.SuperAdmin && callerRole !== UserRole.Admin) {
    // Staff cannot list users
    return NextResponse.json(
      { error: "Forbidden: Admin or SuperAdmin role required" },
      { status: 403 }
    );
  }

  // 2. Parse pagination and filters
  const searchParams = request.nextUrl.searchParams;
  const parsedQuery = ListUsersQuerySchema.safeParse({
    page:      searchParams.get("page") ?? undefined,
    limit:     searchParams.get("limit") ?? undefined,
    clinic_id: searchParams.get("clinic_id") ?? undefined,
    role:      searchParams.get("role") ?? undefined,
  });
  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: "Invalid query parameters", details: parsedQuery.error.flatten() },
      { status: 400 }
    );
  }
  const { page, limit } = parsedQuery.data;

  // 3. SuperAdmin flow: all users, optionally filtered, excluding the caller
  if (callerRole === UserRole.SuperAdmin) {
    const result = await UserRepository.findPage({
      clinic_id:     parsedQuery.data.clinic_id,
      role:          parsedQuery.data.role,
      excludeUserId: session.user.id,
      page,
      limit,
    });
    return NextResponse.json({ users: result.data, total: result.total, page, limit }, { status: 200 });
  }

  // 4. Admin flow: their own clinic only, and only the roles they may see
  //    (can_view on "Staff" and/or "Admins"); ?clinic_id is ignored, ?role narrows
  const callerClinicId = session.user.clinic_id;
  if (!callerClinicId) {
    return NextResponse.json(
      { error: "Forbidden: Admin is not associated with a clinic" },
      { status: 403 }
    );
  }

  const [seesStaff, seesAdmins] = await Promise.all([
    can(session.user, "Staff", "can_view"),
    can(session.user, "Admins", "can_view"),
  ]);
  const visibleRoles = [...(seesStaff ? [UserRole.Staff] : []), ...(seesAdmins ? [UserRole.Admin] : [])];
  const requestedRole = parsedQuery.data.role;
  if (visibleRoles.length === 0 || (requestedRole && !visibleRoles.includes(requestedRole))) {
    return NextResponse.json(
      { error: "Forbidden: You do not have permission to view these team members" },
      { status: 403 }
    );
  }

  const [result, below] = await Promise.all([
    UserRepository.findPage({
      clinic_id:     callerClinicId,
      // Both visible → no role filter (a clinic never contains the SuperAdmin)
      role:          requestedRole ?? (visibleRoles.length === 1 ? visibleRoles[0] : undefined),
      excludeUserId: session.user.id,
      page,
      limit,
    }),
    idsBelow(session.user.id),
  ]);
  const manageable_ids = result.data.filter((u) => below.has(u.id)).map((u) => u.id);
  return NextResponse.json({ users: result.data, total: result.total, page, limit, manageable_ids }, { status: 200 });
}

/**
 * POST /api/users
 *
 * Creates a new Admin or Staff user. Only one SuperAdmin may exist, so a
 * SuperAdmin can only be created while none exists.
 *
 * Auth:          Required
 * Authorization: SuperAdmin only
 *
 * Body:
 *   email      string  (valid email)
 *   password   string  (min 8 chars — hashed with Argon2id before storage)
 *   first_name string
 *   last_name  string
 *   role       "SuperAdmin" | "Admin" | "Staff"
 *   clinic_id  string? (UUID — required for Admin/Staff, must be omitted for SuperAdmin)
 *
 * Responses:
 *   201  { user: PublicUser }
 *   400  Zod validation error or malformed JSON
 *   401  Not authenticated
 *   403  Not SuperAdmin
 *   409  Email already in use / a SuperAdmin already exists
 */
export async function POST(request: NextRequest) {
  // 1. Auth guard — must have a valid JWT cookie
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Authorization — only SuperAdmin may use this endpoint
  const callerRole = session.user.role;
  if (callerRole !== UserRole.SuperAdmin) {
    return NextResponse.json(
      { error: "Forbidden: SuperAdmin role required" },
      { status: 403 }
    );
  }

  // 3. Parse and validate request body with Zod
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = CreateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // 4. The platform allows exactly one SuperAdmin
  if (parsed.data.role === UserRole.SuperAdmin && (await UserRepository.superAdminExists())) {
    return NextResponse.json(
      { error: "Validation failed", details: { fieldErrors: { role: ["Only one SuperAdmin is allowed on the platform."] } } },
      { status: 409 }
    );
  }

  // 5. The clinic must exist, otherwise the insert fails on the foreign key
  if (parsed.data.clinic_id && !(await ClinicRepository.exists(parsed.data.clinic_id))) {
    return NextResponse.json(
      { error: "Validation failed", details: { fieldErrors: { clinic_id: ["Clinic not found."] } } },
      { status: 400 }
    );
  }

  // 6. Check email uniqueness first for a clear message (step 8 still catches a race)
  const exists = await UserRepository.emailExists(parsed.data.email);
  if (exists) {
    return NextResponse.json({ error: "Email already in use" }, { status: 409 });
  }

  // 7. Hash password with Argon2id (memory-hard, OWASP top recommendation)
  const password_hash = await hashPassword(parsed.data.password);

  // 8. Persist via repository — raw password never touches the DB layer.
  //    Two requests at once (e.g. a double-click) can both pass step 6; the
  //    @unique on email then rejects the second insert, which we report as 409.
  let newUser: Awaited<ReturnType<typeof UserRepository.createUser>>;
  try {
    newUser = await UserRepository.createUser({
      ...parsed.data,
      password_hash,
      created_by_id: session.user.id,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json({ error: "Email already in use" }, { status: 409 });
    }
    throw error;
  }

  // 9. A new Admin starts with full access (the SuperAdmin removes what they don't need);
  //    a new Staff member starts with none until someone grants it
  if (newUser.role === UserRole.Admin) {
    await saveGrid(newUser, fullGrid());
  }

  await recordActivity(actorFrom(session), {
    clinicId: newUser.clinic_id,
    action: "user.created",
    target: { type: "user", id: newUser.id },
    summary: `Added ${newUser.role} ${nameOf(newUser)} (${newUser.email})`,
  });

  return NextResponse.json({ user: newUser }, { status: 201 });
}