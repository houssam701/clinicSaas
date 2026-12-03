/**
 * Single source of truth for module-level permissions.
 *
 * Every UserPermission.module_name must be one of PERMISSION_MODULES, so a
 * typo ("appointments") can never silently deny access. Admin and Staff are
 * both checked against these rows; only the SuperAdmin bypasses them.
 * The rules (ceiling, cascade) live in src/services/access.ts.
 * Removing a module: delete its saved rows too (see
 * src/prisma/remove-retired-permissions.ts), or access pages flag them as unknown.
 */

export const PERMISSION_MODULES = [
  "Appointments",
  "Patients",
  "Finances",
  // Clinic-wide figures (totals, lists across all patients); see PERMISSION_MODULE_INFO.Reports
  "Reports",
  // The clinic itself: name, time zone, currency (View / Edit)
  "Settings",
  // The activity log: who did what (View only)
  "Activity",
  // Management: who may see, add, edit (incl. their access) and remove team members
  "Staff",
  "Admins",
] as const;

export type PermissionModule = (typeof PERMISSION_MODULES)[number];

/** Admin-only modules (managing people, and the clinic's own settings). Never Staff. */
export const MANAGEMENT_MODULES: readonly PermissionModule[] = ["Settings", "Activity", "Staff", "Admins"];

export const PERMISSION_ACTIONS = ["can_view", "can_create", "can_edit", "can_delete"] as const;

export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export type PermissionFlags = Record<PermissionAction, boolean>;

/** Every module with its four flags; a module without a stored row is all false. */
export type PermissionGrid = Record<PermissionModule, PermissionFlags>;

/** The actions that apply to a module (all four unless its info narrows them). */
export const moduleActions = (module: PermissionModule): readonly PermissionAction[] =>
  PERMISSION_MODULE_INFO[module].actions ?? PERMISSION_ACTIONS;

export const PERMISSION_ACTION_LABELS: Record<PermissionAction, string> = {
  can_view: "View",
  can_create: "Create",
  can_edit: "Edit",
  can_delete: "Delete",
};

export interface PermissionModuleInfo {
  description: string;
  /** true once its API routes call checkModulePermission */
  enforced: boolean;
  /**
   * The actions that make sense for this module (default: all four). Others
   * are never shown on the access page and never stored (normalizeForRole).
   */
  actions?: readonly PermissionAction[];
}

/**
 * Scope rule (keep it when adding modules):
 *   - A module's own permission covers single records: one patient's
 *     treatments and balance, one appointment.
 *   - "Reports" covers what spans the whole clinic: totals, lists across
 *     every patient, and future statistics (earnings per admin, appointment
 *     figures, exports). It only has View.
 */
export const PERMISSION_MODULE_INFO: Record<PermissionModule, PermissionModuleInfo> = {
  Appointments: { description: "Calendar, bookings and appointment status", enforced: true },
  Patients: { description: "Patient records, history and documents", enforced: true },
  Finances: { description: "Each patient's treatments, what they owe, and recording payments", enforced: true },
  Reports: {
    description: "Clinic-wide figures: money collected and still owed, and every patient's treatments",
    enforced: true,
    actions: ["can_view"],
  },
  Settings: {
    description: "The clinic's name, time zone and currency",
    enforced: true,
    actions: ["can_view", "can_edit"],
  },
  Activity: {
    description: "The activity log: money, access, settings, deletions and security events",
    enforced: true,
    actions: ["can_view"],
  },
  Staff: { description: "See, add, edit and remove staff, and set their access", enforced: true },
  Admins: { description: "See, add, edit and remove other admins, and set their access", enforced: true },
};
