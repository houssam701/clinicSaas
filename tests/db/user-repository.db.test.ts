import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * These tests run against a real PostgreSQL database, because they check what
 * the database itself does: how many rows a delete removes, and the
 * created_by_id foreign key. They are skipped unless TEST_DATABASE_URL is set.
 *
 * Use an empty, throwaway database, never your dev or production one:
 *   createdb clinics_test
 *   npx prisma db update --db postgresql://USER:PASS@localhost:5432/clinics_test
 *   TEST_DATABASE_URL=postgresql://USER:PASS@localhost:5432/clinics_test npm test
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

type Repos = {
  db: typeof import("@/prisma/db").db;
  UserRepository: typeof import("@/repository/user-repository").UserRepository;
  PermissionRepository: typeof import("@/repository/permission-repository").PermissionRepository;
  access: typeof import("@/services/access");
};

describe.skipIf(!TEST_DATABASE_URL)("user and permission repositories (real database)", () => {
  let repos: Repos;
  let clinicId: string;
  const run = Date.now();
  let emailCount = 0;

  beforeAll(async () => {
    // db.ts reads DATABASE_URL when it is first imported, so set it before importing
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    const [{ db }, { UserRepository }, { PermissionRepository }, access] = await Promise.all([
      import("@/prisma/db"),
      import("@/repository/user-repository"),
      import("@/repository/permission-repository"),
      import("@/services/access"),
    ]);
    repos = { db, UserRepository, PermissionRepository, access };

    const clinic = await db.orm.public.Clinic.create({ name: `Test clinic ${run}`, clinic_type: "Dentistry" });
    clinicId = clinic.id;
  });

  afterAll(async () => {
    if (!repos) return;
    const P = repos.db.orm.public;
    const users = await P.User.select("id").where({ clinic_id: clinicId }).all();
    for (const { id } of users) await P.UserPermission.where({ user_id: id }).deleteAndCount();
    // Unlink first so the users can be removed in any order
    await P.User.where({ clinic_id: clinicId }).updateAndCount({ created_by_id: null });
    await P.User.where({ clinic_id: clinicId }).deleteAndCount();
    await P.Clinic.where({ id: clinicId }).deleteAndCount();
  });

  /** A user in the test clinic; createdBy null means a root user (seed or script) */
  async function makeUser(createdBy: string | null) {
    return await repos.db.orm.public.User.create({
      clinic_id: clinicId,
      role: "Admin",
      first_name: "Test",
      last_name: "User",
      email: `user-${run}-${++emailCount}@test.local`,
      password_hash: "not-a-real-hash",
      created_by_id: createdBy,
    });
  }

  async function grantModules(userId: string, modules: string[]) {
    for (const module_name of modules) {
      await repos.db.orm.public.UserPermission.create({ user_id: userId, module_name, can_view: true });
    }
  }

  async function permissionCount(userId: string) {
    return (await repos.db.orm.public.UserPermission.where({ user_id: userId }).all()).length;
  }

  async function creatorOf(userId: string) {
    return (await repos.db.orm.public.User.select("created_by_id").first({ id: userId }))?.created_by_id;
  }

  it("where().delete() removes only one row, which is why the repositories use deleteAndCount()", async () => {
    const user = await makeUser(null);
    await grantModules(user.id, ["Patients", "Appointments", "Finances"]);

    await repos.db.orm.public.UserPermission.where({ user_id: user.id }).delete();

    expect(await permissionCount(user.id)).toBe(2);
  });

  it("deleteUser removes every permission row of the user", async () => {
    const user = await makeUser(null);
    await grantModules(user.id, ["Patients", "Appointments", "Finances"]);

    await repos.UserRepository.deleteUser(user.id);

    expect(await permissionCount(user.id)).toBe(0);
    expect(await repos.UserRepository.findById(user.id)).toBeNull();
  });

  it("deleteUser hands the deleted user's children to their own creator (A creates B, B creates C, delete B)", async () => {
    const a = await makeUser(null);
    const b = await makeUser(a.id);
    const c = await makeUser(b.id);

    await repos.UserRepository.deleteUser(b.id);

    expect(await creatorOf(c.id)).toBe(a.id);
  });

  it("deleteUser of a root user leaves their children as roots (created_by_id null)", async () => {
    const root = await makeUser(null);
    const child = await makeUser(root.id);

    await repos.UserRepository.deleteUser(root.id);

    expect(await creatorOf(child.id)).toBeNull();
  });

  it("the database sets created_by_id to null when a creator is deleted outside deleteUser", async () => {
    const creator = await makeUser(null);
    const child = await makeUser(creator.id);

    await repos.db.orm.public.User.where({ id: creator.id }).delete();

    expect(await creatorOf(child.id)).toBeNull();
  });

  it("the database refuses a created_by_id that is not a real user", async () => {
    await expect(makeUser("00000000-0000-4000-8000-000000000000")).rejects.toThrow();
  });

  it("bulkReplacePermissions replaces every existing row", async () => {
    const user = await makeUser(null);
    await grantModules(user.id, ["Patients", "Appointments", "Finances"]);

    const saved = await repos.PermissionRepository.bulkReplacePermissions(user.id, [
      { module_name: "Patients", can_view: true, can_edit: true },
      { module_name: "Appointments", can_view: true },
    ]);

    expect(saved.map((p) => p.module_name)).toEqual(["Appointments", "Patients"]);
    expect(await permissionCount(user.id)).toBe(2);
  });

  it("saveGrid trims the whole chain below the user, in one transaction", async () => {
    const admin = await makeUser(null);
    const child = await makeUser(admin.id);
    const grandchild = await makeUser(child.id);
    for (const user of [admin, child, grandchild]) {
      await repos.db.orm.public.UserPermission.create({ user_id: user.id, module_name: "Patients", can_view: true, can_edit: true });
    }

    const next = repos.access.emptyGrid();
    next.Patients.can_view = true;
    await repos.access.saveGrid({ id: admin.id, role: "Admin" }, next);

    for (const user of [admin, child, grandchild]) {
      const patients = await repos.PermissionRepository.findByUserAndModule(user.id, "Patients");
      expect(patients).toMatchObject({ can_view: true, can_edit: false });
    }
  });
});
