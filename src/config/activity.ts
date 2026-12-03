/**
 * The sensitive actions the activity log records, grouped for filtering.
 * Add an action here first, then record it in its API route with
 * recordActivity() (src/services/activity.ts). Only what matters for
 * trust and disputes is logged: money, access, settings, deletions, security.
 */

export const ACTIVITY_CATEGORIES = {
  money: "Money",
  access: "People & access",
  settings: "Settings",
  records: "Records",
  security: "Security",
} as const;

export type ActivityCategory = keyof typeof ACTIVITY_CATEGORIES;

export const ACTIVITY_ACTIONS = {
  // Money
  "invoice.created": "money",
  "invoice.updated": "money",
  "invoice.deleted": "money",
  "payment.recorded": "money",
  "payment.removed": "money",
  // A clinic's BienSync subscription, recorded by the SuperAdmin
  "subscription.payment_recorded": "money",
  "subscription.payment_removed": "money",
  // People & access
  "user.created": "access",
  "user.updated": "access",
  "user.deleted": "access",
  "access.changed": "access",
  // Settings
  "clinic.created": "settings",
  "clinic.updated": "settings",
  "clinic.deleted": "settings",
  // Records
  "patient.deleted": "records",
  "document.deleted": "records",
  "appointment.deleted": "records",
  "appointment.canceled": "records",
  "dental_chart.saved": "records",
  // Security
  "password.changed": "security",
  "password.reset": "security",
  "reminders.unsubscribed": "security",
} as const satisfies Record<string, ActivityCategory>;

export type ActivityAction = keyof typeof ACTIVITY_ACTIONS;

/** The actions of a category, for filtering in the database. */
export const actionsIn = (category: ActivityCategory): ActivityAction[] =>
  (Object.keys(ACTIVITY_ACTIONS) as ActivityAction[]).filter((a) => ACTIVITY_ACTIONS[a] === category);

export const ACTIVITY_PAGE_SIZE = 30;
