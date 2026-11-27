import { NextResponse } from "next/server";
import { PlatformRepository } from "@/repository/platform-repository";
import { ClinicRepository } from "@/repository/clinic-repository";
import { StorageRepository } from "@/repository/storage-repository";
import { clinicUsageRows } from "@/services/clinic-usage";
import { platformToday, subscriptionStatus, type SubscriptionState } from "@/lib/subscription";
import { storageState } from "@/lib/storage-size";
import { UserRole } from "@/types/users";
import { authenticate } from "@/services";
import type { PlatformOverview } from "@/types/platform";

/** How many clinics each "needs attention" list shows. */
const ATTENTION_LIMIT = 8;

/**
 * GET /api/platform/overview
 *
 * The whole platform at a glance: clinics, admins, staff and patients;
 * clinics per type; what was added this month (UTC); clinics without an
 * admin; the newest clinics (with their people and patients) and users;
 * subscriptions (counts per state, ended and ending soon); and file storage
 * (total, and clinics at 80% or more of their limit); usage (active, quiet,
 * never used) and the paid or on-trial clinics not using BienSync.
 *
 * Auth:          Required
 * Authorization: SuperAdmin only
 *
 * Responses:
 *   200  { overview: PlatformOverview }
 *   401  Unauthorized
 *   403  Forbidden
 */
export async function GET() {
  const { error } = await authenticate([UserRole.SuperAdmin]);
  if (error) return error;

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
  const [base, dates, limits, usage, usageRows] = await Promise.all([
    PlatformRepository.overview(monthStart, nextMonthStart),
    ClinicRepository.subscriptionDates(),
    ClinicRepository.storageLimits(),
    StorageRepository.usageOfAll(),
    clinicUsageRows(now),
  ]);

  // Subscriptions (a small table per clinic: computed here, not in SQL)
  const today = platformToday(now);
  const counts: Record<SubscriptionState, number> = { trial: 0, active: 0, expired: 0, none: 0 };
  const expired: PlatformOverview["subscriptions"]["expired"] = [];
  const endingSoon: PlatformOverview["subscriptions"]["ending_soon"] = [];
  for (const clinic of dates) {
    const status = subscriptionStatus(clinic, today);
    counts[status.state]++;
    if (status.state === "expired" && status.endsOn) expired.push({ id: clinic.id, name: clinic.name, ended_on: status.endsOn });
    if ((status.state === "trial" || status.state === "active") && status.endingSoon && status.endsOn) {
      endingSoon.push({ id: clinic.id, name: clinic.name, state: status.state, ends_on: status.endsOn, days_left: status.daysLeft ?? 0 });
    }
  }
  expired.sort((a, b) => b.ended_on.localeCompare(a.ended_on));
  endingSoon.sort((a, b) => a.ends_on.localeCompare(b.ends_on));

  // Storage
  const used = new Map(usage.map((u) => [u.clinic_id, u.used_bytes]));
  const almostFull = limits
    .filter((l): l is typeof l & { storage_limit_mb: number } => l.storage_limit_mb !== null)
    .map((l) => ({ id: l.id, name: l.name, used_bytes: used.get(l.id) ?? 0, limit_mb: l.storage_limit_mb }))
    .map((c) => ({ ...c, state: storageState({ usedBytes: c.used_bytes, limitMb: c.limit_mb }) }))
    .filter((c) => c.state === "almost_full" || c.state === "full")
    .sort((a, b) => b.used_bytes / b.limit_mb - a.used_bytes / a.limit_mb)
    .slice(0, ATTENTION_LIMIT)
    .map(({ state, ...c }) => ({ ...c, full: state === "full" }));

  // Usage: paid or on-trial clinics that are not using BienSync (least recently active first)
  const usageCounts: PlatformOverview["usage"]["counts"] = { active: 0, quiet: 0, never_used: 0 };
  for (const row of usageRows) usageCounts[row.health.state]++;
  const notUsing = usageRows
    .filter((r) => r.health.state !== "active" && (r.subscription.state === "trial" || r.subscription.state === "active"))
    .slice(0, ATTENTION_LIMIT)
    .map((r) => ({
      id: r.id,
      name: r.name,
      state: r.health.state as "quiet" | "never_used",
      days_since: r.health.daysSince,
      subscription: r.subscription.state as "trial" | "active",
    }));

  const overview: PlatformOverview = {
    ...base,
    subscriptions: { counts, expired: expired.slice(0, ATTENTION_LIMIT), ending_soon: endingSoon.slice(0, ATTENTION_LIMIT) },
    storage: {
      used_bytes: usage.reduce((n, u) => n + u.used_bytes, 0),
      files: usage.reduce((n, u) => n + u.files, 0),
      almost_full: almostFull,
    },
    usage: { counts: usageCounts, not_using: notUsing },
  };
  return NextResponse.json({ overview }, { status: 200 });
}
