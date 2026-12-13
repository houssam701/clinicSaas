import {
  MANAGEMENT_MODULES,
  PERMISSION_ACTIONS,
  PERMISSION_ACTION_LABELS,
  PERMISSION_MODULES,
  type PermissionAction,
  type PermissionGrid,
  type PermissionModule,
} from "../config/permissions";
import { capitalizeName } from "../lib/person-name";
import {
  emptyGrid,
  exceeding,
  fullGrid,
  gridFromRows,
  intersect,
  normalizeForRole,
  rowsFromGrid,
  sameGrid,
  teamModuleFor,
  unite,
} from "../lib/permission-grid";
import { addedUnder } from "../lib/team-tree";
import { PermissionRepository } from "../repository/permission-repository";
import { UserRepository } from "../repository/user-repository";
import { UserRole } from "../types/users";
import { recordActivity } from "./activity";

/**
 * Access rules, in one place (the pure grid math is in src/lib/permission-grid.ts):
 *   - SuperAdmin can do everything; Admin and Staff can only do what their rows grant.
 *   - Ceiling: nobody can give anyone access they do not have themselves.
 *   - Cascade: access removed from a user is removed from everyone they created.
 *   - Management modules (Staff, Admins) are for Admins only.
 */

export { emptyGrid, fullGrid, teamModuleFor };

type Who = { id: string; role: UserRole | string };

/** What this user can actually do. */
export async function getGrid(user: Who): Promise<PermissionGrid> {
  if (user.role === UserRole.SuperAdmin) return fullGrid();
  return gridFromRows(await PermissionRepository.findByUserId(user.id));
}

export async function can(user: Who, module: PermissionModule, action: PermissionAction): Promise<boolean> {
  if (user.role === UserRole.SuperAdmin) return true;
  const row = await PermissionRepository.findByUserAndModule(user.id, module);
  return !!row?.[action];
}

/**
 * Stores a user's access, then trims everyone they created (recursively) so
 * nobody below them keeps access they no longer have.
 */
export async function saveGrid(target: Who, grid: PermissionGrid): Promise<void> {
  await PermissionRepository.bulkReplacePermissions(target.id, rowsFromGrid(normalizeForRole(grid, target.role)));
  await cascade(target.id, normalizeForRole(grid, target.role), new Set([target.id]));
}

async function cascade(creatorId: string, ceiling: PermissionGrid, visited: Set<string>): Promise<void> {
  for (const child of await UserRepository.findCreatedBy(creatorId)) {
    if (child.role === UserRole.SuperAdmin || visited.has(child.id)) continue;
    visited.add(child.id);

    const current = await getGrid(child);
    const trimmed = normalizeForRole(intersect(current, ceiling), child.role);
    if (!sameGrid(current, trimmed)) {
      await PermissionRepository.bulkReplacePermissions(child.id, rowsFromGrid(trimmed));
    }
    await cascade(child.id, trimmed, visited);
  }
}

export type AccessChangeResult =
  | { ok: true; grid: PermissionGrid }
  | { ok: false; status: 400 | 403; error: string };

/**
 * The only way to change someone's access. Checks that the caller may edit the
 * target, that Staff get no management modules, and the ceiling (an Admin can
 * grant only what they have). Then saves and cascades, and records what
 * changed in the activity log. Used by every /api/users/[id]/permissions route.
 */
export async function applyAccessChange(
  caller: Who & { clinic_id?: string | null; name?: string | null; email?: string | null },
  target: Who & { clinic_id: string | null; first_name?: string; last_name?: string },
  requested: PermissionGrid
): Promise<AccessChangeResult> {
  const denied = await checkTeamAccess(caller, target, "can_edit");
  if (denied) return { ok: false, status: 403, error: denied };

  if (target.role === UserRole.Staff && MANAGEMENT_MODULES.some((m) => PERMISSION_ACTIONS.some((a) => requested[m][a]))) {
    return { ok: false, status: 400, error: "Staff cannot manage people or the clinic settings. Make them an Admin first." };
  }

  const grid = normalizeForRole(requested, target.role);
  const before = await getGrid(target);
  if (caller.role !== UserRole.SuperAdmin) {
    // Only what is newly added must be within the caller's access; access the target
    // already holds (e.g. granted by the SuperAdmin) can be kept or removed
    const [callerGrid, current] = await Promise.all([getGrid(caller), getGrid(target)]);
    const over = exceeding(grid, unite(callerGrid, current));
    if (over.length > 0) {
      return { ok: false, status: 403, error: `You cannot grant access you do not have: ${over.join(", ")}.` };
    }
  }

  await saveGrid(target, grid);

  const changes = accessChanges(before, grid);
  if (changes.length > 0) {
    const who = target.first_name ? capitalizeName(`${target.first_name} ${target.last_name ?? ""}`.trim()) : "a user";
    await recordActivity(
      { id: caller.id, name: caller.name || caller.email || "Unknown user", role: caller.role },
      {
        clinicId: target.clinic_id,
        action: "access.changed",
        target: { type: "user", id: target.id },
        summary: `Changed the access of ${who} (${target.role}): ${changes.join("; ")}`,
      }
    );
  }
  return { ok: true, grid };
}

/** "Finances: + Edit, − Delete" per module that changed. */
function accessChanges(before: PermissionGrid, after: PermissionGrid): string[] {
  const out: string[] = [];
  for (const m of PERMISSION_MODULES) {
    const parts = PERMISSION_ACTIONS.flatMap((a) =>
      before[m][a] === after[m][a] ? [] : [`${after[m][a] ? "+" : "−"} ${PERMISSION_ACTION_LABELS[a]}`]
    );
    if (parts.length) out.push(`${m}: ${parts.join(", ")}`);
  }
  return out;
}

/**
 * Everyone `manager` added, directly or through someone they added, in their
 * clinic. One query: a clinic's team is small.
 */
export async function addedBy(manager: Who & { clinic_id?: string | null }): Promise<Set<string>> {
  if (!manager.clinic_id) return new Set();
  return addedUnder(await UserRepository.creatorLinks(manager.clinic_id), manager.id);
}

/**
 * Whether `caller` may change `target`'s password or email. Whoever controls
 * those can sign in as the target, so an Admin may do it only when the target
 * can do nothing the Admin cannot. Returns an error message, or null when allowed.
 * Call it after checkTeamAccess.
 */
export async function checkSignInChange(caller: Who, target: Who): Promise<string | null> {
  if (caller.role === UserRole.SuperAdmin) return null;
  const [callerGrid, targetGrid] = await Promise.all([getGrid(caller), getGrid(target)]);
  const over = exceeding(targetGrid, callerGrid);
  return over.length > 0
    ? `This person has access you don't have (${over.join(", ")}), so you can't change their password or email. Ask the platform administrator.`
    : null;
}

/**
 * Can `caller` manage `target` with this action ("can_view" to see, "can_edit"
 * to change details or access, "can_delete" to remove)? Returns an error
 * message, or null when allowed. Clinic boundaries and the SuperAdmin are
 * checked here too, so routes only call this.
 */
export async function checkTeamAccess(
  caller: Who & { clinic_id?: string | null },
  target: Who & { clinic_id: string | null },
  action: PermissionAction
): Promise<string | null> {
  if (target.role === UserRole.SuperAdmin) return "The SuperAdmin cannot be managed here.";
  if (caller.role === UserRole.SuperAdmin) return null;
  if (caller.role !== UserRole.Admin) return "Only admins can manage team members.";
  if (!caller.clinic_id || caller.clinic_id !== target.clinic_id) return "This user belongs to another clinic.";
  if (caller.id === target.id) return "You cannot change your own access.";

  // An Admin is managed only by the Admin who added them, or someone above that Admin
  // (otherwise any Admin could take over a peer, the clinic owner included)
  if (target.role === UserRole.Admin && !(await addedBy(caller)).has(target.id)) {
    return "You can only manage admins you added, or admins they added. Ask the platform administrator about the others.";
  }

  const teamModule = teamModuleFor(target.role);
  return (await can(caller, teamModule, action))
    ? null
    : `You do not have permission to ${action.replace("can_", "")} ${teamModule.toLowerCase()}.`;
}
