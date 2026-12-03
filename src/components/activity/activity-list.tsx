import type { ReactNode } from "react";
import Link from "next/link";
import { HiOutlineMagnifyingGlass, HiXMark } from "react-icons/hi2";
import { ACTIVITY_ACTIONS, ACTIVITY_CATEGORIES, type ActivityAction, type ActivityCategory } from "@/config/activity";
import { formatDay, formatTime, zonedParts } from "@/lib/time-zone";
import { FilterForm } from "@/components/ui/filter-form";
import { Pagination } from "@/components/ui/pagination";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ActivityEntry } from "@/types/activity";

const card = "rounded-md border border-slate-300/50 dark:border-slate-800/80 bg-white dark:bg-slate-900/70";

const CATEGORY_TONE: Record<ActivityCategory, BadgeTone> = {
  money: "green",
  access: "blue",
  settings: "gray",
  records: "amber",
  security: "red",
};

export interface ActivityListProps {
  entries: ActivityEntry[];
  total: number;
  page: number;
  pageSize: number;
  category?: ActivityCategory;
  search?: string;
  /** Time zone the times are shown in */
  zone: string;
  loadError: boolean;
  /** Builds this page's URL with filters (from PATHS) */
  hrefFor: (query: { category?: string; search?: string; page?: number }) => string;
  /** The page's own path, for the search form */
  action: string;
  /** Extra hidden inputs for the search form (e.g. the clinic filter) */
  hiddenFields?: ReactNode;
  /** Extra text after each actor, e.g. the clinic name on the platform view */
  contextFor?: (entry: ActivityEntry) => string | null;
}

/**
 * The activity log as a list: newest first, filtered by category tabs and a
 * search box, one page at a time. No client JS. Entries are read-only.
 */
export function ActivityList({
  entries,
  total,
  page,
  pageSize,
  category,
  search,
  zone,
  loadError,
  hrefFor,
  action,
  hiddenFields,
  contextFor,
}: ActivityListProps) {
  const tabs: { label: string; value?: ActivityCategory }[] = [
    { label: "All" },
    ...(Object.entries(ACTIVITY_CATEGORIES) as [ActivityCategory, string][]).map(([value, label]) => ({ label, value })),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <nav aria-label="Filter by kind" className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const active = (category ?? "") === (tab.value ?? "");
            return (
              <Link
                key={tab.label}
                href={hrefFor({ category: tab.value, search })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "px-3 py-1.5 rounded-md text-sm font-semibold transition-colors",
                  active
                    ? "bg-slate-800 text-white dark:bg-white dark:text-slate-900"
                    : "bg-slate-200/60 text-slate-600 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
        <FilterForm
          key={search ?? ""}
          action={action}
          field="search"
          initialValue={search}
          submitLabel="Search"
          trailing={
            search && (
              <>
                <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-slate-300 dark:bg-slate-700" />
                <Link
                  href={hrefFor({ category })}
                  aria-label="Reset search"
                  className="group inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-semibold text-slate-600 dark:text-slate-300 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:border-rose-900 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                >
                  <HiXMark aria-hidden="true" className="h-4 w-4 transition-transform duration-150 group-hover:rotate-90" />
                  Reset
                </Link>
              </>
            )
          }
        >
          {category && <input type="hidden" name="category" value={category} />}
          {hiddenFields}
          <label htmlFor="activity-search" className="sr-only">
            Search by person or what happened
          </label>
          <div className="relative w-full sm:w-80">
            <HiOutlineMagnifyingGlass aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="activity-search"
              name="search"
              type="search"
              defaultValue={search ?? ""}
              placeholder="Search by person or action"
              className="block h-9 w-full pl-9 pr-3 text-sm font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-white placeholder-slate-400 transition-all hover:border-primary/40 focus:outline-none focus:ring-4 focus:ring-primary/20 focus:border-primary"
            />
          </div>
        </FilterForm>
      </div>

      <div className={card}>
        {loadError ? (
          <p className="p-8 text-center text-sm text-red-600">Could not load the activity. Please refresh the page.</p>
        ) : entries.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-semibold text-slate-700 dark:text-slate-200">{search || category ? "Nothing matches." : "Nothing recorded yet."}</p>
            <p className="mt-1 text-sm text-slate-500">
              {search || category ? "Try another tab or search." : "Payments, access changes, settings and deletions will appear here."}
            </p>
          </div>
        ) : (
          <ol className="divide-y divide-slate-100 dark:divide-slate-800">
            {entries.map((entry) => {
              const at = new Date(entry.created_at);
              const kind = ACTIVITY_ACTIONS[entry.action as ActivityAction] as ActivityCategory | undefined;
              const context = contextFor?.(entry);
              return (
                <li key={entry.id} className="grid grid-cols-1 gap-x-5 gap-y-1 px-5 py-4 sm:grid-cols-[8.5rem_1fr]">
                  <time dateTime={entry.created_at} className="text-sm tabular-nums text-slate-500 dark:text-slate-400">
                    {formatDay(zonedParts(at, zone).date)}, {formatTime(at, zone)}
                  </time>
                  <div className="min-w-0">
                    <p className="text-sm text-slate-800 dark:text-slate-100 break-words">{entry.summary}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{entry.actor_name}</span>
                        {entry.actor_role && <span> · {entry.actor_role}</span>}
                        {context && <span> · {context}</span>}
                      </span>
                      {kind && <Badge tone={CATEGORY_TONE[kind]}>{ACTIVITY_CATEGORIES[kind]}</Badge>}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {!loadError && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          itemLabel={total === 1 ? "entry" : "entries"}
          hrefForPage={(p) => hrefFor({ category, search, page: p })}
        />
      )}
    </div>
  );
}
