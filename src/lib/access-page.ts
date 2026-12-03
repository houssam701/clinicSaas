import { cache } from "react";
import { sendApiJson, serverApiFetch } from "@/lib/server-api";
import { API_PATHS } from "@/config/path";
import { PERMISSION_MODULES, type PermissionGrid } from "@/config/permissions";
import { fullGrid, gridFromRows, gridVersion, viewOnly } from "@/lib/permission-grid";
import { isReadOnly } from "@/lib/subscription";
import { UserRole, type PublicUser } from "@/types/users";
import type { UserPermissionModel } from "@/types/permissions";
import type { ClinicModel } from "@/types/clinics";

export type AccessPageData = {
  me: PublicUser;
  user: PublicUser;
  /** The user's current access */
  grid: PermissionGrid;
  /** What the signed-in user can give: their own access, or everything for the SuperAdmin */
  ceiling: PermissionGrid;
  /** Saved rows whose module is not in PERMISSION_MODULES (ignored by every check) */
  unknownModules: string[];
  /** gridVersion(grid): the form sends it back so a save over someone else's change is refused */
  version: string;
  /** Whether the signed-in user may change this user's access (GET /api/users/[id] can_manage) */
  canManage: boolean;
};

/**
 * The signed-in user, their clinic (null for the SuperAdmin; its clinic_type
 * tells a page which clinic-specific fields apply) and what they can do
 * (everything for the SuperAdmin), from one GET /api/auth/me call. Null when
 * it cannot be loaded: signed out, a server error, or the API unreachable.
 *
 * Wrapped in React's cache(), so the layout and the page share one result per
 * request instead of each calling the API. A new request always reads fresh
 * permissions, so revoked access still applies on the next click.
 *
 * readOnly: the clinic's subscription has ended. The grid is then view only,
 * so pages hide add, edit and delete (the API refuses them anyway).
 */
export const loadMyAccess = cache(
  async (): Promise<{ me: PublicUser; clinic: ClinicModel | null; grid: PermissionGrid; readOnly: boolean } | null> => {
    const res = await sendApiJson(API_PATHS.auth.me, "GET");
    if (!res?.ok) return null;
    const {
      user: me,
      clinic,
      permissions,
    }: { user: PublicUser; clinic: ClinicModel | null; permissions: UserPermissionModel[] } = await res.json();
    if (me.role === UserRole.SuperAdmin) return { me, clinic, grid: fullGrid(), readOnly: false };
    const readOnly = !!clinic && isReadOnly(clinic);
    const grid = gridFromRows(permissions);
    return { me, clinic, grid: readOnly ? viewOnly(grid) : grid, readOnly };
  }
);

/**
 * Loads everything an access page needs through the API: the signed-in user
 * and their access (shared with the layout via loadMyAccess), the target user,
 * and the target's permissions.
 *
 * Returns null only when the user is not there for this caller (404, or 403:
 * another clinic, which is hidden the same way), and "error" for anything else
 * (an expired session, a 500, the API unreachable), so a failure never looks
 * like "not found".
 */
export async function loadAccessPage(userId: string): Promise<AccessPageData | null | "error"> {
  let mine, userRes, permissionsRes;
  try {
    [mine, userRes, permissionsRes] = await Promise.all([
      loadMyAccess(),
      serverApiFetch(API_PATHS.users.detail(userId)),
      serverApiFetch(API_PATHS.users.permissions(userId)),
    ]);
  } catch {
    return "error"; // serverApiFetch throws when the API cannot be reached
  }
  if (userRes.status === 404 || userRes.status === 403) return null;
  if (!mine || !userRes.ok || !permissionsRes.ok) return "error";

  const { user, can_manage }: { user: PublicUser; can_manage?: boolean } = await userRes.json();
  const { permissions }: { permissions: UserPermissionModel[] } = await permissionsRes.json();

  const grid = gridFromRows(permissions);
  return {
    me: mine.me,
    user,
    grid,
    version: gridVersion(grid),
    canManage: !!can_manage,
    ceiling: mine.grid,
    unknownModules: permissions
      .map((p) => p.module_name)
      .filter((name) => !(PERMISSION_MODULES as readonly string[]).includes(name)),
  };
}
