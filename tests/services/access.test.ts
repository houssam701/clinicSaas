import { beforeEach, describe, expect, it, vi } from "vitest";

// The access rules run for real; only the tables are replaced by an in-memory
// store: users (who created whom) and permission rows.
vi.mock("../../src/repository/permission-repository", () => ({
  PermissionRepository: {
    findByUserId:           vi.fn(),
    findByUserAndModule:    vi.fn(),
    bulkReplacePermissions: vi.fn(),
  },
}));
vi.mock("../../src/repository/user-repository", () => ({
  UserRepository: {
    findCreatedBy: vi.fn(),
    findCreatorId: vi.fn(),
  },
}));
vi.mock("../../src/repository/transaction", () => ({
  inTransaction: vi.fn(),
}));

import { PermissionRepository } from "../../src/repository/permission-repository";
import { UserRepository } from "../../src/repository/user-repository";
import { inTransaction } from "../../src/repository/transaction";
import { applyAccessChange, checkTeamAccess, getGrid, isBelow, saveGrid } from "../../src/services/access";
import { emptyGrid, gridVersion } from "../../src/lib/permission-grid";
import type { PermissionAction, PermissionGrid, PermissionModule } from "../../src/config/permissions";
import { UserRole } from "../../src/types/users";

// ─── In-memory store ─────────────────────────────────────────────────────────

const CLINIC = "11111111-1111-4111-8111-111111111111";
const TX = { orm: "the-transaction" };

type User = { id: string; role: UserRole; clinic_id: string | null; created_by: string | null };
type Row = { module_name: string } & Partial<Record<PermissionAction, boolean>>;

let users: Record<string, User>;
let rows: Record<string, Row[]>;

function addUser(id: string, role: UserRole, createdBy: string | null): User {
  users[id] = { id, role, clinic_id: role === UserRole.SuperAdmin ? null : CLINIC, created_by: createdBy };
  return users[id];
}

/** A grid with exactly these actions, e.g. grid({ Patients: ["can_view", "can_edit"] }) */
function grid(spec: Partial<Record<PermissionModule, PermissionAction[]>>): PermissionGrid {
  const g = emptyGrid();
  for (const [module, actions] of Object.entries(spec)) {
    for (const action of actions ?? []) g[module as PermissionModule][action] = true;
  }
  return g;
}

function give(userId: string, spec: Partial<Record<PermissionModule, PermissionAction[]>>) {
  rows[userId] = Object.entries(spec).map(([module_name, actions]) => ({
    module_name,
    ...Object.fromEntries((actions ?? []).map((a) => [a, true])),
  }));
}

beforeEach(() => {
  vi.resetAllMocks();
  users = {};
  rows = {};

  vi.mocked(inTransaction).mockImplementation((async (work: (tx: unknown) => Promise<unknown>) => work(TX)) as never);
  vi.mocked(PermissionRepository.findByUserId).mockImplementation((async (id: string) => rows[id] ?? []) as never);
  vi.mocked(PermissionRepository.findByUserAndModule).mockImplementation((async (id: string, module: string) =>
    (rows[id] ?? []).find((r) => r.module_name === module) ?? null) as never);
  vi.mocked(PermissionRepository.bulkReplacePermissions).mockImplementation((async (id: string, next: Row[]) => {
    rows[id] = next;
    return next;
  }) as never);
  vi.mocked(UserRepository.findCreatedBy).mockImplementation((async (id: string) =>
    Object.values(users).filter((u) => u.created_by === id).map(({ id, role }) => ({ id, role }))) as never);
  vi.mocked(UserRepository.findCreatorId).mockImplementation(async (id: string) => users[id]?.created_by ?? null);
});

// ─── Ceiling ─────────────────────────────────────────────────────────────────

describe("the ceiling", () => {
  it("refuses access the Admin does not have, and saves nothing", async () => {
    const admin = addUser("admin", UserRole.Admin, null);
    const staff = addUser("staff", UserRole.Staff, "admin");
    give("admin", { Patients: ["can_view"], Staff: ["can_view", "can_edit"] });

    const result = await applyAccessChange(admin, staff, grid({ Patients: ["can_view", "can_edit"] }));

    expect(result).toMatchObject({ ok: false, status: 403 });
    expect(!result.ok && result.error).toMatch(/cannot grant access you do not have: Patients/);
    expect(PermissionRepository.bulkReplacePermissions).not.toHaveBeenCalled();
  });

  it("lets an Admin grant access they have", async () => {
    const admin = addUser("admin", UserRole.Admin, null);
    const staff = addUser("staff", UserRole.Staff, "admin");
    give("admin", { Patients: ["can_view", "can_edit"], Staff: ["can_view", "can_edit"] });

    const result = await applyAccessChange(admin, staff, grid({ Patients: ["can_view", "can_edit"] }));

    expect(result.ok).toBe(true);
    expect((await getGrid(staff)).Patients).toMatchObject({ can_view: true, can_edit: true });
  });

  it("lets an Admin keep access the target already had above the Admin's own (granted by the SuperAdmin)", async () => {
    const admin = addUser("admin", UserRole.Admin, null);
    const staff = addUser("staff", UserRole.Staff, "admin");
    give("admin", { Patients: ["can_view"], Staff: ["can_view", "can_edit"] });
    give("staff", { Patients: ["can_view", "can_edit"], Finances: ["can_view"] });

    // Removes Finances, keeps Patients edit, which the Admin does not have
    const result = await applyAccessChange(admin, staff, grid({ Patients: ["can_view", "can_edit"] }));

    expect(result.ok).toBe(true);
  });
});

// ─── Two people editing the same user ────────────────────────────────────────

describe("expected version", () => {
  it("refuses a save made from a page loaded before someone else's change (409), and saves nothing", async () => {
    const superAdmin = addUser("super", UserRole.SuperAdmin, null);
    const staff = addUser("staff", UserRole.Staff, "super");
    give("staff", { Patients: ["can_view"] });
    const loaded = gridVersion(await getGrid(staff));

    give("staff", { Patients: ["can_view", "can_edit"] }); // someone else saved in between

    const result = await applyAccessChange(superAdmin, staff, grid({ Patients: ["can_view"], Finances: ["can_view"] }), loaded);

    expect(result).toMatchObject({ ok: false, status: 409 });
    expect(PermissionRepository.bulkReplacePermissions).not.toHaveBeenCalled();
  });

  it("saves when the access is still what the page loaded", async () => {
    const superAdmin = addUser("super", UserRole.SuperAdmin, null);
    const staff = addUser("staff", UserRole.Staff, "super");
    give("staff", { Patients: ["can_view"] });
    const loaded = gridVersion(await getGrid(staff));

    const result = await applyAccessChange(superAdmin, staff, grid({ Patients: ["can_view", "can_edit"] }), loaded);

    expect(result.ok).toBe(true);
  });
});

// ─── Staff and management modules ────────────────────────────────────────────

describe("management modules", () => {
  it("refuses giving Staff the Staff or Admins modules (400)", async () => {
    const superAdmin = addUser("super", UserRole.SuperAdmin, null);
    const staff = addUser("staff", UserRole.Staff, "super");

    for (const managementModule of ["Staff", "Admins"] as const) {
      const result = await applyAccessChange(superAdmin, staff, grid({ [managementModule]: ["can_view"] }));
      expect(result).toMatchObject({ ok: false, status: 400 });
    }
    expect(PermissionRepository.bulkReplacePermissions).not.toHaveBeenCalled();
  });
});

// ─── Who can manage whom ─────────────────────────────────────────────────────

describe("checkTeamAccess", () => {
  it("refuses an Admin changing their own access", async () => {
    const admin = addUser("admin", UserRole.Admin, null);
    give("admin", { Admins: ["can_view", "can_edit"] });

    expect(await checkTeamAccess(admin, admin, "can_edit")).toBe("You cannot change your own access.");
  });

  it("tells an Admin trying to delete themselves exactly that", async () => {
    const admin = addUser("admin", UserRole.Admin, null);
    give("admin", { Admins: ["can_view", "can_delete"] });

    expect(await checkTeamAccess(admin, admin, "can_delete")).toBe("You cannot delete yourself.");
  });

  it("lets an Admin view a peer Admin, but not edit or delete them", async () => {
    addUser("super", UserRole.SuperAdmin, null);
    const admin = addUser("admin", UserRole.Admin, "super");
    const peer = addUser("peer", UserRole.Admin, "super");
    give("admin", { Admins: ["can_view", "can_edit", "can_delete"] });

    expect(await checkTeamAccess(admin, peer, "can_view")).toBeNull();
    expect(await checkTeamAccess(admin, peer, "can_edit")).toMatch(/only manage team members you added/);
    expect(await checkTeamAccess(admin, peer, "can_delete")).toMatch(/only manage team members you added/);
  });

  it("lets an Admin manage users two levels below them", async () => {
    const admin = addUser("admin", UserRole.Admin, null);
    addUser("child-admin", UserRole.Admin, "admin");
    const grandchild = addUser("grandchild", UserRole.Staff, "child-admin");
    give("admin", { Staff: ["can_view", "can_edit"] });

    expect(await checkTeamAccess(admin, grandchild, "can_edit")).toBeNull();
  });
});

describe("isBelow", () => {
  it("stops on a loop in the created_by data instead of running forever", async () => {
    addUser("a", UserRole.Admin, "b");
    addUser("b", UserRole.Admin, "a");

    expect(await isBelow("someone-else", "a")).toBe(false);
  });
});

// ─── Cascade ─────────────────────────────────────────────────────────────────

describe("saveGrid", () => {
  it("removes access taken from a user from everyone below them, grandchildren included", async () => {
    addUser("super", UserRole.SuperAdmin, null);
    const admin = addUser("admin", UserRole.Admin, "super");
    addUser("child", UserRole.Admin, "admin");
    addUser("grandchild", UserRole.Staff, "child");
    give("admin", { Patients: ["can_view", "can_edit"] });
    give("child", { Patients: ["can_view", "can_edit"] });
    give("grandchild", { Patients: ["can_view", "can_edit"] });

    await saveGrid(admin, grid({ Patients: ["can_view"] }));

    for (const id of ["admin", "child", "grandchild"]) {
      expect((await getGrid(users[id])).Patients).toMatchObject({ can_view: true, can_edit: false });
    }
  });

  it("saves the user and the whole cascade in one transaction", async () => {
    addUser("super", UserRole.SuperAdmin, null);
    const admin = addUser("admin", UserRole.Admin, "super");
    addUser("child", UserRole.Staff, "admin");
    give("child", { Patients: ["can_view", "can_edit"] });

    await saveGrid(admin, grid({ Patients: ["can_view"] }));

    expect(inTransaction).toHaveBeenCalledTimes(1);
    const calls = vi.mocked(PermissionRepository.bulkReplacePermissions).mock.calls;
    expect(calls.map((c) => c[0])).toEqual(["admin", "child"]);
    for (const call of calls) expect(call[2]).toBe(TX);
  });

  it("fails as a whole when the cascade fails, so the caller sees the error", async () => {
    addUser("super", UserRole.SuperAdmin, null);
    const admin = addUser("admin", UserRole.Admin, "super");
    addUser("child", UserRole.Staff, "admin");
    give("child", { Patients: ["can_view", "can_edit"] });
    vi.mocked(UserRepository.findCreatedBy).mockRejectedValueOnce(new Error("connection lost"));

    await expect(saveGrid(admin, grid({ Patients: ["can_view"] }))).rejects.toThrow("connection lost");
  });
});
