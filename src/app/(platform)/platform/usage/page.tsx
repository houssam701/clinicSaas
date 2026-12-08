import Link from "next/link";
import { redirect } from "next/navigation";
import { HiOutlineMagnifyingGlass, HiXMark } from "react-icons/hi2";
import { serverApiFetch } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { QUIET_AFTER_DAYS, USAGE_WINDOW_DAYS } from "@/config/usage";
import { DEFAULT_PAGE_SIZE } from "@/types/pagination";
import { USAGE_FILTERS, type UsageFilter, type UsageResponse } from "@/types/usage";
import { totalPages } from "@/lib/pagination";
import { timeAgo } from "@/lib/clinic-health";
import { FilterForm } from "@/components/ui/filter-form";
import { Pagination } from "@/components/ui/pagination";
import { HealthBadge } from "@/components/platform/health-badge";
import { SubscriptionBadge } from "@/components/platform/subscription-badge";

const card = "rounded-xl glass-card";
const PAGE_SIZE = DEFAULT_PAGE_SIZE;

const TAB_LABEL: Record<UsageFilter, string> = {
  all: "All",
  quiet: "Quiet",
  never_used: "Never used",
  active: "Active",
};

/**
 * Server Component: Usage (SuperAdmin)
 *
 * Is each clinic using BienSync? From GET /api/platform/usage: Active (a
 * sign-in, patient or appointment in the last 14 days), Quiet (nothing for 14
 * days or more), Never used (no patient or appointment yet), with the last
 * sign-in, what was added in the last 30 days and the subscription. The
 * least recently active clinics come first: those are the ones to call.
 */
export default async function PlatformUsagePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; search?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const status: UsageFilter = (USAGE_FILTERS as readonly string[]).includes(sp.status ?? "") ? (sp.status as UsageFilter) : "all";
  const search = sp.search?.trim().slice(0, 100) || undefined;
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const tabStatus = status === "all" ? undefined : status;

  const res = await serverApiFetch(API_PATHS.platform.usage({ status: tabStatus, search, page, limit: PAGE_SIZE }));
  const data: UsageResponse | null = res.ok ? await res.json() : null;
  if (data && data.total > 0 && page > totalPages(data.total, PAGE_SIZE)) {
    redirect(PATHS.platform.usage({ status: tabStatus, search, page: totalPages(data.total, PAGE_SIZE) }));
  }
  const tabCount = (f: UsageFilter) => (!data ? undefined : f === "all" ? data.counts.active + data.counts.quiet + data.counts.never_used : data.counts[f]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">Usage</h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-1">
          Is each clinic using BienSync? Least recently active first: those are the ones to call.
        </p>
      </div>

      {!data ? (
        <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          Couldn&apos;t load usage. Refresh the page to try again.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {(
              [
                ["active", "Active", `Sign-in, patient or appointment in the last ${QUIET_AFTER_DAYS} days`, "text-slate-800 dark:text-white"],
                ["quiet", "Quiet", `Nothing for ${QUIET_AFTER_DAYS} days or more`, "text-amber-600 dark:text-amber-400"],
                ["never_used", "Never used", "No patient or appointment yet", "text-slate-800 dark:text-white"],
              ] as const
            ).map(([key, label, hint, color]) => (
              <Link
                key={key}
                href={PATHS.platform.usage({ status: key })}
                className={`${card} block p-5 hover:border-primary/40 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20`}
              >
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
                <p className={`mt-2 text-3xl font-black tracking-tight tabular-nums ${data.counts[key] ? color : "text-slate-800 dark:text-white"}`}>{data.counts[key]}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>
              </Link>
            ))}
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <nav aria-label="Filter by usage" className="flex flex-wrap gap-2">
              {USAGE_FILTERS.map((f) => {
                const active = f === status;
                return (
                  <Link
                    key={f}
                    href={PATHS.platform.usage({ status: f === "all" ? undefined : f, search })}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${
                      active
                        ? "bg-slate-800 text-white dark:bg-white dark:text-slate-900"
                        : "bg-slate-200/60 text-slate-600 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                    }`}
                  >
                    {TAB_LABEL[f]}
                    <span className={`tabular-nums text-xs ${active ? "opacity-80" : "text-slate-500"}`}>{tabCount(f)}</span>
                  </Link>
                );
              })}
            </nav>

            <FilterForm
              key={search ?? ""}
              action={PATHS.platform.usage()}
              field="search"
              initialValue={search}
              submitLabel="Search"
              trailing={
                search && (
                  <Link
                    href={PATHS.platform.usage({ status: tabStatus })}
                    aria-label="Reset search"
                    className="group inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-rose-900 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <HiXMark aria-hidden="true" className="h-4 w-4 transition-transform duration-150 group-hover:rotate-90" />
                    Reset
                  </Link>
                )
              }
            >
              {tabStatus && <input type="hidden" name="status" value={tabStatus} />}
              <label htmlFor="usage-search" className="sr-only">
                Search clinics by name
              </label>
              <div className="relative min-w-0 flex-1 sm:flex-none sm:w-64">
                <HiOutlineMagnifyingGlass aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="usage-search"
                  name="search"
                  type="search"
                  defaultValue={search ?? ""}
                  placeholder="Search by name"
                  className="block h-9 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-sm font-medium text-slate-800 placeholder-slate-400 transition-all hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </FilterForm>
          </div>

          <section className={`${card} overflow-x-auto`}>
            {data.clinics.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                {search ? "No clinic matches this search." : status === "all" ? "No clinics yet." : "No clinics here right now."}
              </p>
            ) : (
              <table className="w-full min-w-[52rem] text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Clinic</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Usage</th>
                    <th scope="col" className="px-5 py-3 font-semibold whitespace-nowrap">Last sign-in</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold whitespace-nowrap">Appointments</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold whitespace-nowrap">Patients</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Subscription</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.clinics.map((c) => (
                    <tr key={c.id} className="align-middle hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5">
                        <Link href={PATHS.platform.users.list({ clinic_id: c.id })} className="font-semibold text-slate-800 hover:text-primary dark:text-white">
                          {c.name}
                        </Link>
                        <span className="block text-xs text-slate-500 dark:text-slate-400">
                          {c.clinic_type} · {c.people} {c.people === 1 ? "person" : "people"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <HealthBadge health={c.health} />
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-slate-600 dark:text-slate-300">{timeAgo(c.last_sign_in)}</td>
                      <td className="px-5 py-3.5 text-right tabular-nums">
                        <span className="font-semibold text-slate-800 dark:text-white">{c.appointments_recent}</span>
                        <span className="block text-xs text-slate-500 dark:text-slate-400">{c.appointments} in total</span>
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums">
                        <span className="font-semibold text-slate-800 dark:text-white">{c.patients_recent}</span>
                        <span className="block text-xs text-slate-500 dark:text-slate-400">{c.patients} in total</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <Link
                          href={PATHS.platform.clinics.subscription(c.id)}
                          aria-label={`Subscription of ${c.name}`}
                          className="-m-1 inline-block rounded-md p-1 hover:bg-primary/5 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
                        >
                          <SubscriptionBadge status={c.subscription} showDate={false} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Appointments and patients: added in the last {USAGE_WINDOW_DAYS} days (bold), and in total.
          </p>
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            hrefForPage={(p) => PATHS.platform.usage({ status: tabStatus, search, page: p })}
            itemLabel={data.total === 1 ? "clinic" : "clinics"}
          />
        </>
      )}
    </div>
  );
}
