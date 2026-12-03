import { redirect } from "next/navigation";
import { serverApiFetch } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { loadMyAccess } from "@/lib/access-page";
import { totalPages } from "@/lib/pagination";
import { ActivityList } from "@/components/activity/activity-list";
import { ACTIVITY_CATEGORIES, ACTIVITY_PAGE_SIZE, type ActivityCategory } from "@/config/activity";
import { UserRole } from "@/types/users";
import type { ActivityEntry } from "@/types/activity";

const card = "rounded-md border border-slate-300/50 dark:border-slate-800/80 bg-white dark:bg-slate-900/70";

/**
 * Server Component: Activity
 *
 * The clinic's activity log (who did what: money, access, settings,
 * deletions, security), from GET /api/activity. Admins with View on
 * "Activity". Times in the clinic's time zone. Read-only.
 */
export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string; page?: string }>;
}) {
  const [params, access] = await Promise.all([searchParams, loadMyAccess()]);

  if (!access?.grid.Activity.can_view || access.me.role !== UserRole.Admin) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">Activity</h1>
        <div className={`${card} p-10 text-center`}>
          <p className="font-semibold text-slate-700 dark:text-slate-200">You don&apos;t have access to the activity log.</p>
          <p className="mt-1 text-sm text-slate-500">Ask your clinic admin if you need it.</p>
        </div>
      </div>
    );
  }

  const category = params.category && params.category in ACTIVITY_CATEGORIES ? (params.category as ActivityCategory) : undefined;
  const search = params.search?.trim().slice(0, 100) || undefined;
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);

  const res = await serverApiFetch(API_PATHS.activity({ category, search, page, limit: ACTIVITY_PAGE_SIZE }));
  const { entries = [], total = 0 }: { entries?: ActivityEntry[]; total?: number } = res.ok ? await res.json() : {};
  if (res.ok && total > 0 && page > totalPages(total, ACTIVITY_PAGE_SIZE)) {
    redirect(PATHS.activity({ category, search, page: totalPages(total, ACTIVITY_PAGE_SIZE) }));
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">Activity</h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-1">
          Who did what: money, access, settings, deletions and security. Entries cannot be edited or removed.
        </p>
      </div>
      <ActivityList
        entries={entries}
        total={total}
        page={page}
        pageSize={ACTIVITY_PAGE_SIZE}
        category={category}
        search={search}
        zone={access.clinic?.timezone ?? "UTC"}
        loadError={!res.ok}
        hrefFor={(q) => PATHS.activity(q)}
        action={PATHS.activity()}
      />
    </div>
  );
}
