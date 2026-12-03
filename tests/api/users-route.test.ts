import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { NextRequest } from "next/server";

// The routes are tested without a database or a real login:
// auth() and the repositories are replaced by mocks we control per test.
vi.mock("../../src/lib/auth", () => ({ auth: vi.fn() }));
// The activity log writes to the database; tests only check the response
vi.mock("../../src/services/activity", async (original) => ({
  ...(await original<typeof import("../../src/services/activity")>()),
  recordActivity: vi.fn(),
}));
vi.mock("../../src/repository/user-repository", () => ({
  UserRepository: {
    findById:          vi.fn(),
    findAll:           vi.fn(),
    findPage:          vi.fn(),
    createUser:        vi.fn(),
    updateUser:        vi.fn(),
    deleteUser:        vi.fn(),
    emailExists:       vi.fn(),
    emailExistsExcept: vi.fn(),
    superAdminExists:  vi.fn(),
    findCreatorId:     vi.fn(),
    findCreatedBy:     vi.fn(),
  },
}));
vi.mock("../../src/repository/clinic-repository", () => ({
  ClinicRepository: { exists: vi.fn(), findById: vi.fn() },
}));
// Only the permission table is mocked; the real rules in services/access.ts run.
vi.mock("../../src/repository/permission-repository", () => ({
  PermissionRepository: {
    findByUserAndModule:    vi.fn(),
    findByUserId:           vi.fn(),
    bulkReplacePermissions: vi.fn(),
  },
}));

import { auth } from "../../src/lib/auth";
import { UserRepository } from "../../src/repository/user-repository";
import { ClinicRepository } from "../../src/repository/clinic-repository";
import { PermissionRepository } from "../../src/repository/permission-repository";
import type { PermissionAction, PermissionModule } from "../../src/config/permissions";
import { GET as LIST, POST } from "../../src/app/api/users/route";
import { GET as GET_PERMISSIONS } from "../../src/app/api/users/[id]/permissions/route";
import { GET, PATCH, DELETE } from "../../src/app/api/users/[id]/route";
import { UserRole } from "../../src/types/users";

// ─── Fixtures ────────────────────────────────────────────────────────────────

const CLINIC_A = "11111111-1111-4111-8111-111111111111";
const CLINIC_B = "22222222-2222-4222-8222-222222222222";

const SUPER_ADMIN = { id: "super-admin", role: UserRole.SuperAdmin, clinic_id: null };
const ADMIN_A     = { id: "admin-a",     role: UserRole.Admin,      clinic_id: CLINIC_A };
const STAFF_A     = { id: "staff-a",     role: UserRole.Staff,      clinic_id: CLINIC_A };
const STAFF_B     = { id: "staff-b",     role: UserRole.Staff,      clinic_id: CLINIC_B };
const ADMIN_B     = { id: "admin-b",     role: UserRole.Admin,      clinic_id: CLINIC_B };

type Caller = { id: string; role: UserRole; clinic_id: string | null };

function signInAs(caller: Caller | null) {
  (auth as unknown as Mock).mockResolvedValue(caller ? { user: caller } : null);
}

/** The user the repository returns for the id in the URL. */
function targetIs(user: Caller) {
  vi.mocked(UserRepository.findById).mockResolvedValue({
    ...user,
    first_name: "Test",
    last_name:  "User",
    email:      `${user.id}@clinic.test`,
  } as never);
}

function request(method: string, body?: unknown) {
  return new NextRequest("http://localhost/api/users/x", {
    method,
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

/** The signed-in Admin holds these actions on this module (e.g. "Staff": ["can_edit"]). */
function grant(module: PermissionModule, actions: PermissionAction[]) {
  vi.mocked(PermissionRepository.findByUserAndModule).mockImplementation((async (_userId: string, m: PermissionModule) =>
    m === module ? Object.fromEntries(actions.map((a) => [a, true])) : null) as never);
}

/** Who created whom (user id → creator id); anyone missing is a root user. */
function creators(chain: Record<string, string>) {
  vi.mocked(UserRepository.findCreatorId).mockImplementation(async (id: string) => chain[id] ?? null);
  vi.mocked(UserRepository.findCreatedBy).mockImplementation((async (id: string) =>
    Object.entries(chain).filter(([, creator]) => creator === id).map(([child]) => ({ id: child, role: UserRole.Staff }))) as never);
}

const routeContext = (id: string) => ({ params: Promise.resolve({ id }) });

const uniqueViolation = () => Object.assign(new Error("duplicate key"), { kind: "sql_query", sqlState: "23505" });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(ClinicRepository.exists).mockResolvedValue(true);
  // "Their Staff": Admin A added Staff A
  creators({ [STAFF_A.id]: ADMIN_A.id });
});

// ─── PATCH /api/users/[id] ───────────────────────────────────────────────────

describe("PATCH /api/users/[id]", () => {
  it("returns 401 when not logged in", async () => {
    signInAs(null);
    const res = await PATCH(request("PATCH", { first_name: "New" }), routeContext(STAFF_A.id));
    expect(res.status).toBe(401);
  });

  it("forbids an Admin of clinic A from editing a Staff user in clinic B (403)", async () => {
    signInAs(ADMIN_A);
    targetIs(STAFF_B);
    const res = await PATCH(request("PATCH", { first_name: "Hacked" }), routeContext(STAFF_B.id));
    expect(res.status).toBe(403);
    expect(UserRepository.updateUser).not.toHaveBeenCalled();
  });

  it("forbids an Admin without edit permission on Admins from editing another Admin (403)", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_edit"]); // Staff only, not Admins
    targetIs({ ...ADMIN_B, clinic_id: CLINIC_A });
    const res = await PATCH(request("PATCH", { first_name: "X" }), routeContext(ADMIN_B.id));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/do not have permission/);
    expect(UserRepository.updateUser).not.toHaveBeenCalled();
  });

  it("forbids an Admin without edit permission on Staff from editing their Staff (403)", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_view"]);
    targetIs(STAFF_A);
    const res = await PATCH(request("PATCH", { first_name: "X" }), routeContext(STAFF_A.id));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/do not have permission/);
    expect(UserRepository.updateUser).not.toHaveBeenCalled();
  });

  it("forbids an Admin from promoting their Staff to Admin, even with edit permission (403)", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_edit"]);
    targetIs(STAFF_A);
    const res = await PATCH(request("PATCH", { role: UserRole.Admin }), routeContext(STAFF_A.id));
    expect(res.status).toBe(403);
    expect(UserRepository.updateUser).not.toHaveBeenCalled();
  });

  it("forbids an Admin from moving their Staff to another clinic (403)", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_edit"]);
    targetIs(STAFF_A);
    const res = await PATCH(request("PATCH", { clinic_id: CLINIC_B }), routeContext(STAFF_A.id));
    expect(res.status).toBe(403);
    expect(UserRepository.updateUser).not.toHaveBeenCalled();
  });

  it("lets an Admin with edit permission on Staff edit a Staff member they added (200)", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_edit"]);
    targetIs(STAFF_A);
    vi.mocked(UserRepository.updateUser).mockResolvedValue({ ...STAFF_A, first_name: "New" } as never);
    const res = await PATCH(request("PATCH", { first_name: "New" }), routeContext(STAFF_A.id));
    expect(res.status).toBe(200);
    expect(UserRepository.updateUser).toHaveBeenCalledWith(STAFF_A.id, { first_name: "New" });
  });

  it("lets an Admin edit a Staff member added by an Admin they added (200)", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_edit"]);
    creators({ "admin-c": ADMIN_A.id, "staff-c": "admin-c" });
    targetIs({ id: "staff-c", role: UserRole.Staff, clinic_id: CLINIC_A });
    vi.mocked(UserRepository.updateUser).mockResolvedValue({} as never);
    const res = await PATCH(request("PATCH", { first_name: "New" }), routeContext("staff-c"));
    expect(res.status).toBe(200);
  });

  it("forbids an Admin from editing a peer Admin they did not add, even with edit permission on Admins (403)", async () => {
    signInAs(ADMIN_A);
    grant("Admins", ["can_edit"]);
    creators({ "admin-peer": SUPER_ADMIN.id, [ADMIN_A.id]: SUPER_ADMIN.id });
    targetIs({ id: "admin-peer", role: UserRole.Admin, clinic_id: CLINIC_A });
    const res = await PATCH(request("PATCH", { first_name: "X" }), routeContext("admin-peer"));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/only manage team members you added/);
    expect(UserRepository.updateUser).not.toHaveBeenCalled();
  });

  it("forbids an Admin from setting a password for a Staff member they added (403)", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_edit"]);
    targetIs(STAFF_A);
    const res = await PATCH(request("PATCH", { password: "a-new-password" }), routeContext(STAFF_A.id));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/email or password/);
    expect(UserRepository.updateUser).not.toHaveBeenCalled();
  });

  it("forbids an Admin from changing the email of a Staff member they added (403)", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_edit"]);
    targetIs(STAFF_A);
    const res = await PATCH(request("PATCH", { email: "attacker@evil.test" }), routeContext(STAFF_A.id));
    expect(res.status).toBe(403);
    expect(UserRepository.updateUser).not.toHaveBeenCalled();
  });

  it("lets the SuperAdmin set a user's password (200)", async () => {
    signInAs(SUPER_ADMIN);
    targetIs(STAFF_A);
    vi.mocked(UserRepository.updateUser).mockResolvedValue({} as never);
    const res = await PATCH(request("PATCH", { password: "a-new-password" }), routeContext(STAFF_A.id));
    expect(res.status).toBe(200);
  });

  it("forbids Staff from editing another user (403)", async () => {
    signInAs(STAFF_A);
    targetIs({ ...STAFF_B, clinic_id: CLINIC_A });
    const res = await PATCH(request("PATCH", { first_name: "X" }), routeContext(STAFF_B.id));
    expect(res.status).toBe(403);
  });

  it("forbids Staff from changing their own email or role (403)", async () => {
    signInAs(STAFF_A);
    targetIs(STAFF_A);
    const emailRes = await PATCH(request("PATCH", { email: "new@clinic.test" }), routeContext(STAFF_A.id));
    const roleRes  = await PATCH(request("PATCH", { role: UserRole.Admin }), routeContext(STAFF_A.id));
    expect(emailRes.status).toBe(403);
    expect(roleRes.status).toBe(403);
    expect(UserRepository.updateUser).not.toHaveBeenCalled();
  });

  it("refuses a second SuperAdmin (409)", async () => {
    signInAs(SUPER_ADMIN);
    targetIs(ADMIN_A);
    const res = await PATCH(request("PATCH", { role: UserRole.SuperAdmin }), routeContext(ADMIN_A.id));
    expect(res.status).toBe(409);
    expect(UserRepository.updateUser).not.toHaveBeenCalled();
  });

  it("refuses removing the role from the only SuperAdmin (400)", async () => {
    signInAs(SUPER_ADMIN);
    targetIs(SUPER_ADMIN);
    const res = await PATCH(request("PATCH", { role: UserRole.Admin }), routeContext(SUPER_ADMIN.id));
    expect(res.status).toBe(400);
  });

  it("returns 409, not 500, when another request takes the email first", async () => {
    signInAs(SUPER_ADMIN);
    targetIs(STAFF_A);
    vi.mocked(UserRepository.emailExistsExcept).mockResolvedValue(false); // the check passes...
    vi.mocked(UserRepository.updateUser).mockRejectedValue(uniqueViolation()); // ...but the write loses the race
    const res = await PATCH(request("PATCH", { email: "taken@clinic.test" }), routeContext(STAFF_A.id));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Email already in use" });
  });
});

// ─── GET /api/users/[id] ─────────────────────────────────────────────────────

describe("GET /api/users/[id]", () => {
  it("forbids an Admin from viewing a user in another clinic (403)", async () => {
    signInAs(ADMIN_A);
    targetIs(STAFF_B);
    const res = await GET(request("GET"), routeContext(STAFF_B.id));
    expect(res.status).toBe(403);
  });

  it("forbids Staff from viewing another user's profile (403)", async () => {
    signInAs(STAFF_A);
    targetIs({ ...STAFF_B, clinic_id: CLINIC_A });
    const res = await GET(request("GET"), routeContext(STAFF_B.id));
    expect(res.status).toBe(403);
  });

  it("forbids an Admin without view permission on Staff from viewing a Staff member (403)", async () => {
    signInAs(ADMIN_A);
    grant("Admins", ["can_view"]); // Admins only, not Staff
    targetIs(STAFF_A);
    const res = await GET(request("GET"), routeContext(STAFF_A.id));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/do not have permission to view staff/);
  });

  it("forbids an Admin without view permission on Staff from reading a Staff member's access (403)", async () => {
    signInAs(ADMIN_A);
    grant("Admins", ["can_view"]);
    targetIs(STAFF_A);
    const res = await GET_PERMISSIONS(request("GET"), { params: Promise.resolve({ id: "44444444-4444-4444-8444-444444444444" }) });
    expect(res.status).toBe(403);
    expect(PermissionRepository.findByUserId).not.toHaveBeenCalled();
  });

  it("tells the page an Admin may manage a Staff member they added, with edit permission", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_view", "can_edit"]);
    targetIs(STAFF_A);
    const res = await GET(request("GET"), routeContext(STAFF_A.id));
    expect(res.status).toBe(200);
    expect((await res.json()).can_manage).toBe(true);
  });

  it("lets an Admin view a peer Admin, but says they cannot manage them", async () => {
    signInAs(ADMIN_A);
    grant("Admins", ["can_view", "can_edit"]);
    creators({ "admin-peer": SUPER_ADMIN.id });
    targetIs({ id: "admin-peer", role: UserRole.Admin, clinic_id: CLINIC_A });
    const res = await GET(request("GET"), routeContext("admin-peer"));
    expect(res.status).toBe(200);
    expect((await res.json()).can_manage).toBe(false);
  });
});

describe("GET /api/users (Admin)", () => {
  it("lists the clinic's team and marks only the users below the Admin as manageable", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_view"]);
    creators({ [STAFF_A.id]: ADMIN_A.id, "staff-other": SUPER_ADMIN.id });
    vi.mocked(UserRepository.findPage).mockResolvedValue({
      data: [STAFF_A, { id: "staff-other", role: UserRole.Staff, clinic_id: CLINIC_A }],
      total: 2,
    } as never);
    const res = await LIST(new NextRequest("http://localhost/api/users"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.users).toHaveLength(2);
    expect(body.manageable_ids).toEqual([STAFF_A.id]);
  });
});

// ─── DELETE /api/users/[id] ──────────────────────────────────────────────────

describe("DELETE /api/users/[id]", () => {
  it("forbids an Admin from deleting Staff in another clinic (403)", async () => {
    signInAs(ADMIN_A);
    targetIs(STAFF_B);
    const res = await DELETE(request("DELETE"), routeContext(STAFF_B.id));
    expect(res.status).toBe(403);
    expect(UserRepository.deleteUser).not.toHaveBeenCalled();
  });

  it("forbids Staff from deleting anyone (403)", async () => {
    signInAs(STAFF_A);
    targetIs({ ...STAFF_B, clinic_id: CLINIC_A });
    const res = await DELETE(request("DELETE"), routeContext(STAFF_B.id));
    expect(res.status).toBe(403);
    expect(UserRepository.deleteUser).not.toHaveBeenCalled();
  });

  it("forbids an Admin without delete permission on Staff from deleting their Staff (403)", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_view", "can_edit"]);
    targetIs(STAFF_A);
    const res = await DELETE(request("DELETE"), routeContext(STAFF_A.id));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/do not have permission/);
    expect(UserRepository.deleteUser).not.toHaveBeenCalled();
  });

  it("forbids an Admin from deleting a Staff member the SuperAdmin added (403)", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_delete"]);
    creators({ [STAFF_A.id]: SUPER_ADMIN.id });
    targetIs(STAFF_A);
    const res = await DELETE(request("DELETE"), routeContext(STAFF_A.id));
    expect(res.status).toBe(403);
    expect(UserRepository.deleteUser).not.toHaveBeenCalled();
  });

  it("lets an Admin with delete permission on Staff delete a Staff member they added (204)", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_delete"]);
    targetIs(STAFF_A);
    const res = await DELETE(request("DELETE"), routeContext(STAFF_A.id));
    expect(res.status).toBe(204);
    expect(UserRepository.deleteUser).toHaveBeenCalledWith(STAFF_A.id);
  });
});

// ─── POST /api/users ─────────────────────────────────────────────────────────

describe("POST /api/users", () => {
  const newStaff = {
    email:      "new@clinic.test",
    password:   "a-strong-password",
    first_name: "New",
    last_name:  "Staff",
    role:       UserRole.Staff,
    clinic_id:  CLINIC_A,
  };

  it("forbids an Admin from creating users here (403)", async () => {
    signInAs(ADMIN_A);
    const res = await POST(request("POST", newStaff));
    expect(res.status).toBe(403);
    expect(UserRepository.createUser).not.toHaveBeenCalled();
  });

  it("returns 409 when the email is already in use", async () => {
    signInAs(SUPER_ADMIN);
    vi.mocked(UserRepository.emailExists).mockResolvedValue(true);
    const res = await POST(request("POST", newStaff));
    expect(res.status).toBe(409);
    expect(UserRepository.createUser).not.toHaveBeenCalled();
  });

  it("returns 409, not 500, when two requests create the same email at once", async () => {
    signInAs(SUPER_ADMIN);
    vi.mocked(UserRepository.superAdminExists).mockResolvedValue(true);
    vi.mocked(UserRepository.emailExists).mockResolvedValue(false); // both requests see "free"...
    vi.mocked(UserRepository.createUser).mockRejectedValue(uniqueViolation()); // ...the second insert fails
    const res = await POST(request("POST", newStaff));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Email already in use" });
  });

  it("still surfaces unexpected database errors as failures", async () => {
    signInAs(SUPER_ADMIN);
    vi.mocked(UserRepository.emailExists).mockResolvedValue(false);
    vi.mocked(UserRepository.createUser).mockRejectedValue(new Error("connection lost"));
    await expect(POST(request("POST", newStaff))).rejects.toThrow("connection lost");
  });
});
