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
  gridVersion,
  normalizeForRole,
  rowsFromGrid,
  sameGrid,
  teamModuleFor,
  unite,
} from "../lib/permission-grid";
import { PermissionRepository } from "../repository/permission-repository";
import { inTransaction, type Queryable, type Tx } from "../repository/transaction";
import { UserRepository } from "../repository/user-repository";
import { UserRole } from "../types/users";
import { recordActivity } from "./activity";

/**
 * Access rules, in one place (the pure grid math is in src/lib/permission-grid.ts):
 *   - SuperAdmin can do everything; Admin and Staff can only do what their rows grant.
 *   - Ceiling: nobody can give anyone access they do not have themselves.
 *   - Cascade: access removed from a user is removed from everyone they created.
 *   - Management modules (Staff, Admins) are for Admins only.
 *   - An Admin manages (edits, deletes, changes access of) only users below them:
 *     people they created, or that those people created. Users with no creator
 *     (created_by_id null: seed or setup script) are managed by the SuperAdmin only.
 */

export { emptyGrid, fullGrid, teamModuleFor };

type Who = { id: string; role: UserRole | string };

/** What this user can actually do. */
export async function getGrid(user: Who, q?: Queryable): Promise<PermissionGrid> {
  if (user.role === UserRole.SuperAdmin) return fullGrid();
  return gridFromRows(await PermissionRepository.findByUserId(user.id, q));
}

export async function can(user: Who, module: PermissionModule, action: PermissionAction): Promise<boolean> {
  if (user.role === UserRole.SuperAdmin) return true;
  const row = await PermissionRepository.findByUserAndModule(user.id, module);
  return !!row?.[action];
}

/**
 * Stores a user's access, then trims everyone they created (recursively) so
 * nobody below them keeps access they no longer have. One transaction: if any
 * step fails, nothing is saved, so a parent never loses access while their
 * children keep it.
 */
export async function saveGrid(target: Who, grid: PermissionGrid): Promise<void> {
  const normalized = normalizeForRole(grid, target.role);
  await inTransaction(async (tx) => {
    await PermissionRepository.bulkReplacePermissions(target.id, rowsFromGrid(normalized), tx);
    await cascade(target.id, normalized, new Set([target.id]), tx);
  });
}

async function cascade(creatorId: string, ceiling: PermissionGrid, visited: Set<string>, tx: Tx): Promise<void> {
  for (const child of await UserRepository.findCreatedBy(creatorId, tx)) {
    if (child.role === UserRole.SuperAdmin || visited.has(child.id)) continue;
    visited.add(child.id);

    const current = await getGrid(child, tx);
    const trimmed = normalizeForRole(intersect(current, ceiling), child.role);
    if (!sameGrid(current, trimmed)) {
      await PermissionRepository.bulkReplacePermissions(child.id, rowsFromGrid(trimmed), tx);
    }
    await cascade(child.id, trimmed, visited, tx);
  }
}

/**
 * Ids of everyone below this user in the created_by chain (the people an Admin
 * may manage). One query per level of the tree.
 */
export async function idsBelow(userId: string): Promise<Set<string>> {
  const below = new Set<string>();
  let level = [userId];
  while (level.length > 0) {
    const next: string[] = [];
    for (const id of level) {
      for (const child of await UserRepository.findCreatedBy(id)) {
        if (child.id === userId || below.has(child.id)) continue;
        below.add(child.id);
        next.push(child.id);
      }
    }
    level = next;
  }
  return below;
}

/**
 * Is `userId` below `ancestorId` in the created_by chain (created by them, or
 * by someone they created, and so on)? Walks up from the user; the visited set
 * stops a loop in bad data from running forever.
 */
export async function isBelow(ancestorId: string, userId: string): Promise<boolean> {
  const visited = new Set<string>([userId]);
  let current = await UserRepository.findCreatorId(userId);
  while (current && !visited.has(current)) {
    if (current === ancestorId) return true;
    visited.add(current);
    current = await UserRepository.findCreatorId(current);
  }
  return false;
}

export type AccessChangeResult =
  | { ok: true; grid: PermissionGrid }
  | { ok: false; status: 400 | 403 | 409; error: string };

/**
 * The only way to change someone's access. Checks that the caller may edit the
 * target, that Staff get no management modules, and the ceiling (an Admin can
 * grant only what they have). Then saves and cascades, and records what
 * changed in the activity log. Used by every /api/users/[id]/permissions route.
 */
export async function applyAccessChange(
  caller: Who & { clinic_id?: string | null; name?: string | null; email?: string | null },
  target: Who & { clinic_id: string | null; first_name?: string; last_name?: string },
  requested: PermissionGrid,
  /** gridVersion of the access the caller's form loaded; omitted by callers without a form */
  expectedVersion?: string
): Promise<AccessChangeResult> {
  const denied = await checkTeamAccess(caller, target, "can_edit");
  if (denied) return { ok: false, status: 403, error: denied };

  if (target.role === UserRole.Staff && MANAGEMENT_MODULES.some((m) => PERMISSION_ACTIONS.some((a) => requested[m][a]))) {
    return { ok: false, status: 400, error: "Staff cannot manage people or the clinic settings. Make them an Admin first." };
  }

  const grid = normalizeForRole(requested, target.role);
  const before = await getGrid(target);
  if (expectedVersion !== undefined && expectedVersion !== gridVersion(before)) {
    return { ok: false, status: 409, error: "Someone else changed this access. Reload the page to see the latest." };
  }

  if (caller.role !== UserRole.SuperAdmin) {
    // Only what is newly added must be within the caller's access; access the target
    // already holds (e.g. granted by the SuperAdmin) can be kept or removed
    const callerGrid = await getGrid(caller);
    const over = exceeding(grid, unite(callerGrid, before));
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
 * Can `caller` manage `target` with this action ("can_view" to see, "can_edit"
 * to change details or access, "can_delete" to remove)? Returns an error
 * message, or null when allowed. Clinic boundaries and the SuperAdmin are
 * checked here too, so routes only call this.
 *
 * Viewing needs can_view and the same clinic. Editing and deleting also need
 * the target to be below the caller (isBelow), so an Admin cannot take over a
 * peer Admin, or a user the SuperAdmin gave more access than the Admin has.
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
  if (caller.id === target.id) {
    if (action === "can_view") return null;
    return action === "can_delete" ? "You cannot delete yourself." : "You cannot change your own access.";
  }

  const teamModule = teamModuleFor(target.role);
  if (!(await can(caller, teamModule, action))) {
    return `You do not have permission to ${action.replace("can_", "")} ${teamModule.toLowerCase()}.`;
  }
  if (action !== "can_view" && !(await isBelow(caller.id, target.id))) {
    return "You can only manage team members you added, or that they added.";
  }
  return null;
}
