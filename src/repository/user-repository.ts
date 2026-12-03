import { db } from "../prisma/db";
import type { Queryable } from "./transaction";
import type { UsersModel, PublicUser, CreateUserInput, UpdateUserData } from "../types/users";
import { UserRole } from "../types/users";
import { pageOffset, type PaginatedResult, type PaginationInput } from "../types/pagination";
import { normalizeEmail } from "../lib/email-address";

type UserListFilter = {
  clinic_id?: string;
  role?: UserRole;
  excludeUserId?: string;
};

export class UserRepository {

  // ── Auth ────────────────────────────────────────────────────────────────────

  /**
   * Returns the full user row including password_hash.
   * Used only during login to verify credentials.
   */
  static async findByEmail(email: string): Promise<UsersModel | null> {
    const user = await db.orm.public.User
      .where((u) => u.email.eq(normalizeEmail(email)))
      .first();
    // Prisma 8 .first() returns the model row or null — shape matches UsersModel
    return user ?? null;
  }

  /**
   * Returns the public user shape by ID — password_hash is excluded.
   * Used for /auth/me and post-creation responses.
   */
  static async findById(id: string): Promise<PublicUser | null> {
    const user = await db.orm.public.User
      .select("id", "clinic_id", "role", "first_name", "last_name", "email", "created_by_id", "last_sign_in_at", "created_at", "updated_at")
      .first({ id });
    // .select() narrows the return to only the listed fields — matches PublicUser exactly
    return user ?? null;
  }

  /**
   * What a signed-in session must still match, read on every request: the
   * user exists, their role and clinic, and their password hash (a change
   * signs out every session). Never returned to a client.
   */
  static async findSessionState(id: string) {
    const user = await db.orm.public.User
      .select("id", "clinic_id", "role", "first_name", "last_name", "email", "password_hash")
      .first({ id });
    return user ?? null;
  }

  // ── User Creation ────────────────────────────────────────────────────────────

  /**
   * Persists a new user to the database.
   * password_hash must be hashed before calling this — never pass a raw password.
   * Returns PublicUser (no password_hash).
   */
  static async createUser(
    data: CreateUserInput & { password_hash: string; created_by_id: string }
  ): Promise<PublicUser> {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password, ...rest } = data; // strip raw password before insert
    rest.email = normalizeEmail(rest.email);
    // .select() before .create() narrows the returned row — password_hash is not listed
    const user = await db.orm.public.User
      .select("id", "clinic_id", "role", "first_name", "last_name", "email", "created_by_id", "last_sign_in_at", "created_at", "updated_at")
      .create(rest);
    return user;
  }

  /** Records a successful sign-in (for the SuperAdmin's Usage page). Never blocks the sign-in. */
  static async recordSignIn(id: string): Promise<void> {
    try {
      await db.orm.public.User.where({ id }).updateAndCount({ last_sign_in_at: new Date().toISOString() });
    } catch (error) {
      console.error("[auth] could not record the sign-in time", error);
    }
  }

  // ── Queries ──────────────────────────────────────────────────────────────────

  /**
   * Returns a list of public users filtered by optional clinic_id and/or role.
   * Can exclude a specific user ID (e.g. the calling SuperAdmin).
   * Results are sorted by creation date descending.
   */
  static async findAll(filter?: UserListFilter): Promise<PublicUser[]> {
    return UserRepository.listQuery(filter).orderBy((u) => u.created_at.desc()).all();
  }

  /**
   * Same filters as findAll, one page at a time.
   * The page rows and the total count run in parallel.
   */
  static async findPage(
    filter: UserListFilter & PaginationInput
  ): Promise<PaginatedResult<PublicUser>> {
    const query = UserRepository.listQuery(filter);
    const [data, agg] = await Promise.all([
      query
        .orderBy((u) => u.created_at.desc())
        .limit(filter.limit)
        .offset(pageOffset(filter))
        .all(),
      query.aggregate((a) => ({ count: a.count() })),
    ]);
    return { data, total: agg.count };
  }

  /** Builds the filtered user query shared by findAll and findPage. */
  private static listQuery(filter?: UserListFilter) {
    let query = db.orm.public.User.select(
      "id",
      "clinic_id",
      "role",
      "first_name",
      "last_name",
      "email",
      "created_by_id",
      "last_sign_in_at",
      "created_at",
      "updated_at"
    );

    const clinicId = filter?.clinic_id;
    if (clinicId) {
      query = query.where({ clinic_id: clinicId });
    }

    const role = filter?.role;
    if (role) {
      query = query.where({ role });
    }

    const excludeUserId = filter?.excludeUserId;
    if (excludeUserId) {
      query = query.where((u) => u.id.neq(excludeUserId));
    }

    return query;
  }

  // ── User Mutation ────────────────────────────────────────────────────────────

  /**
   * Updates an existing user and returns the updated public user shape.
   */
  static async updateUser(
    id: string,
    data: UpdateUserData
  ): Promise<PublicUser | null> {
    const updated = await db.orm.public.User
      .where({ id })
      .select("id", "clinic_id", "role", "first_name", "last_name", "email", "created_by_id", "last_sign_in_at", "created_at", "updated_at")
      .update(data.email === undefined ? data : { ...data, email: normalizeEmail(data.email) });
    return updated ?? null;
  }

  /**
   * Deletes a user by ID. Cleans up dependent user_permissions and unlinks appointments
   * inside a transaction to maintain referential integrity.
   */
  static async deleteUser(id: string): Promise<boolean> {
    return await db.transaction(async (tx) => {
      // 1. Delete associated permissions if any exist
      await tx.orm.public.UserPermission.where({ user_id: id }).deleteAndCount();

      // 1b. Their password reset links
      await tx.orm.public.PasswordResetToken.where({ user_id: id }).deleteAndCount();

      // 2. Unassign staff from appointments (set user_id to null)
      await tx.orm.public.Appointment.where({ user_id: id }).updateAndCount({ user_id: null });

      // 3. Hand the users they created to their own creator, so access cascades stay connected
      const deleted = await tx.orm.public.User.select("created_by_id").first({ id });
      await tx.orm.public.User
        .where({ created_by_id: id })
        .updateAndCount({ created_by_id: deleted?.created_by_id ?? null });

      // 4. Delete user
      await tx.orm.public.User.where({ id }).delete();

      return true;
    });
  }

  /** Users this user created (id and role only), for the access cascade. */
  static async findCreatedBy(creatorId: string, q: Queryable = db): Promise<Pick<PublicUser, "id" | "role">[]> {
    return await q.orm.public.User
      .select("id", "role")
      .where({ created_by_id: creatorId })
      .all();
  }

  /** Who created this user: their id, or null for a root user (or an unknown id). */
  static async findCreatorId(id: string): Promise<string | null> {
    const row = await db.orm.public.User.select("created_by_id").first({ id });
    return row?.created_by_id ?? null;
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  /** Returns true if an account with this email already exists. */
  static async emailExists(email: string): Promise<boolean> {
    const result = await db.orm.public.User
      .where((u) => u.email.eq(normalizeEmail(email)))
      .aggregate((a) => ({ count: a.count() }));
    return result.count > 0;
  }

  /** Returns true if an account with this email already exists for another user. */
  static async emailExistsExcept(email: string, excludeUserId: string): Promise<boolean> {
    const result = await db.orm.public.User
      .where((u) => u.email.eq(normalizeEmail(email)))
      .where((u) => u.id.neq(excludeUserId))
      .aggregate((a) => ({ count: a.count() }));
    return result.count > 0;
  }

  /** Returns true if at least one SuperAdmin exists — used by the bootstrap endpoint. */
  static async superAdminExists(): Promise<boolean> {
    const result = await db.orm.public.User
      .where({ role: "SuperAdmin" })
      .aggregate((a) => ({ count: a.count() }));
    return result.count > 0;
  }
}