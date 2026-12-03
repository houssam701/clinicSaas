import type { ClinicType } from "./clinics";
import type { UserRole } from "./users";
import type { SubscriptionState } from "../lib/subscription";
import type { ClinicHealthState } from "../lib/clinic-health";

/** A clinic on the overview, with how many people and patients it has. */
export interface OverviewClinic {
  id: string;
  name: string;
  clinic_type: ClinicType;
  created_at: string;
  admins: number;
  staff: number;
  patients: number;
}

export interface OverviewUser {
  id: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  clinic: { id: string; name: string } | null;
  created_at: string;
}

/** GET /api/platform/overview: the whole platform at a glance (SuperAdmin). */
export interface PlatformOverview {
  totals: { clinics: number; admins: number; staff: number; patients: number };
  clinics_by_type: { clinic_type: ClinicType; count: number }[];
  /** Since the start of this month (UTC): the platform has no single time zone */
  this_month: { clinics: number; patients: number; appointments: number };
  /** Clinics nobody can manage yet: no Admin. `count` is all of them, `clinics` the newest few */
  without_admin: { count: number; clinics: { id: string; name: string }[] };
  recent_clinics: OverviewClinic[];
  recent_users: OverviewUser[];
  /** Subscriptions today: how many clinics in each state, and the ones to act on */
  subscriptions: {
    counts: Record<SubscriptionState, number>;
    /** Ended trials or paid periods, most recently ended first */
    expired: { id: string; name: string; ended_on: string }[];
    /** Trials or paid periods ending within ENDING_SOON_DAYS, soonest first */
    ending_soon: { id: string; name: string; state: "trial" | "active"; ends_on: string; days_left: number }[];
  };
  /** File storage: the bucket's total and clinics at 80% or more of their limit */
  storage: { used_bytes: number; files: number; almost_full: { id: string; name: string; used_bytes: number; limit_mb: number; full: boolean }[] };
  /** Usage: clinics per state, and paid or on-trial clinics that are not using BienSync (quiet or never used) */
  usage: {
    counts: Record<ClinicHealthState, number>;
    not_using: { id: string; name: string; state: "quiet" | "never_used"; days_since: number | null; subscription: "trial" | "active" }[];
  };
}
