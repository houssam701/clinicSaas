import Link from "next/link";
import { redirect } from "next/navigation";
import { HiOutlineMagnifyingGlass, HiOutlinePlus, HiXMark } from "react-icons/hi2";
import { serverApiFetch } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { ENDING_SOON_DAYS } from "@/config/subscriptions";
import { DEFAULT_PAGE_SIZE } from "@/types/pagination";
import { BILLING_FILTERS, type BillingFilter, type BillingResponse } from "@/types/billing";
import { totalPages } from "@/lib/pagination";
import { formatDate } from "@/lib/patient-format";
import { formatMoney, toCents } from "@/lib/money";
import { FilterForm } from "@/components/ui/filter-form";
import { Pagination } from "@/components/ui/pagination";
import { SubscriptionBadge } from "@/components/platform/subscription-badge";

const card = "rounded-xl glass-card";
const PAGE_SIZE = DEFAULT_PAGE_SIZE;

const TAB_LABEL: Record<BillingFilter, string> = {
  all: "All",
  ending_soon: `Ending within ${ENDING_SOON_DAYS} days`,
  expired: "Expired",
  trial: "On trial",
  active: "Paid",
  none: "Not set",
};

const money = (amount: string, currency: string) => formatMoney(toCents(amount), currency);

/**
 * Server Component: Billing (SuperAdmin)
 *
 * Every clinic's subscription in one place, from GET /api/platform/billing:
 * how many clinics are paid, on trial, ending soon or expired; what was
 * received this month; the clinics (by tab and name) with their dates and
 * latest payment; and the latest payments. Each clinic opens its own
 * subscription page to record a payment or change the trial.
 */
export default async function PlatformBillingPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; search?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const status: BillingFilter = (BILLING_FILTERS as readonly string[]).includes(sp.status ?? "") ? (sp.status as BillingFilter) : "all";
  const search = sp.search?.trim().slice(0, 100) || undefined;
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const tabStatus = status === "all" ? undefined : status;

  const res = await serverApiFetch(API_PATHS.platform.billing({ status: tabStatus, search, page, limit: PAGE_SIZE }));
  const data: BillingResponse | null = res.ok ? await res.json() : null;
  if (data && data.total > 0 && page > totalPages(data.total, PAGE_SIZE)) {
    redirect(PATHS.platform.billing({ status: tabStatus, search, page: totalPages(data.total, PAGE_SIZE) }));
  }

  const tabCount = (f: BillingFilter) =>
    !data ? undefined : f === "all" ? data.counts.trial + data.counts.active + data.counts.expired + data.counts.none : data.counts[f];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">Billing</h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-1">
          Every clinic&apos;s subscription. Payments are made outside BienSync; record them on the clinic&apos;s page.
        </p>
      </div>

      {!data ? (
        <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          Couldn&apos;t load billing. Refresh the page to try again.
        </p>
      ) : (
        <>
          {/* Summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className={`${card} p-5`}>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Received this month</p>
              {data.received_this_month.length === 0 ? (
                <p className="mt-2 text-3xl font-black tracking-tight text-slate-800 dark:text-white">0</p>
              ) : (
                <ul className="mt-2 space-y-0.5">
                  {data.received_this_month.map((r) => (
                    <li key={r.currency} className="text-2xl font-black tracking-tight tabular-nums text-slate-800 dark:text-white">
                      {money(r.amount, r.currency)}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {(() => {
                  const n = data.received_this_month.reduce((sum, r) => sum + r.payments, 0);
                  return `${n} payment${n === 1 ? "" : "s"} since the 1st`;
                })()}
              </p>
            </div>
            <Link href={PATHS.platform.billing({ status: "active" })} className={`${card} block p-5 hover:border-primary/40 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20`}>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Paid</p>
              <p className="mt-2 text-3xl font-black tracking-tight tabular-nums text-slate-800 dark:text-white">{data.counts.active}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{data.counts.trial} on trial</p>
            </Link>
            <Link href={PATHS.platform.billing({ status: "ending_soon" })} className={`${card} block p-5 hover:border-primary/40 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20`}>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Ending within {ENDING_SOON_DAYS} days</p>
              <p className={`mt-2 text-3xl font-black tracking-tight tabular-nums ${data.counts.ending_soon ? "text-amber-600 dark:text-amber-400" : "text-slate-800 dark:text-white"}`}>
                {data.counts.ending_soon}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Trials and paid periods</p>
            </Link>
            <Link href={PATHS.platform.billing({ status: "expired" })} className={`${card} block p-5 hover:border-primary/40 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20`}>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Expired</p>
              <p className={`mt-2 text-3xl font-black tracking-tight tabular-nums ${data.counts.expired ? "text-rose-600 dark:text-rose-400" : "text-slate-800 dark:text-white"}`}>
                {data.counts.expired}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{data.counts.none} not set</p>
            </Link>
          </div>

          {/* Tabs + search */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <nav aria-label="Filter by subscription" className="flex flex-wrap gap-2">
              {BILLING_FILTERS.map((f) => {
                const active = f === status;
                return (
                  <Link
                    key={f}
                    href={PATHS.platform.billing({ status: f === "all" ? undefined : f, search })}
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
              action={PATHS.platform.billing()}
              field="search"
              initialValue={search}
              submitLabel="Search"
              trailing={
                search && (
                  <Link
                    href={PATHS.platform.billing({ status: tabStatus })}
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
              <label htmlFor="billing-search" className="sr-only">
                Search clinics by name
              </label>
              <div className="relative min-w-0 flex-1 sm:flex-none sm:w-64">
                <HiOutlineMagnifyingGlass aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="billing-search"
                  name="search"
                  type="search"
                  defaultValue={search ?? ""}
                  placeholder="Search by name"
                  className="block h-9 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-sm font-medium text-slate-800 placeholder-slate-400 transition-all hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </FilterForm>
          </div>

          {/* Clinics */}
          <section className={`${card} overflow-x-auto`}>
            {data.clinics.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                {search ? "No clinic matches this search." : status === "all" ? "No clinics yet." : "No clinics here right now."}
              </p>
            ) : (
              <table className="w-full min-w-[48rem] text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Clinic</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-5 py-3 font-semibold whitespace-nowrap">Trial ends</th>
                    <th scope="col" className="px-5 py-3 font-semibold whitespace-nowrap">Paid until</th>
                    <th scope="col" className="px-5 py-3 font-semibold whitespace-nowrap">Last payment</th>
                    <th scope="col" className="px-5 py-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.clinics.map((c) => (
                    <tr key={c.id} className="align-middle hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5">
                        <Link href={PATHS.platform.clinics.subscription(c.id)} className="font-semibold text-slate-800 hover:text-primary dark:text-white">
                          {c.name}
                        </Link>
                        <span className="block text-xs text-slate-500 dark:text-slate-400">{c.clinic_type}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <SubscriptionBadge status={c.status} showDate={false} />
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                        {c.trial_ends_at ? formatDate(c.trial_ends_at) : "—"}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                        {c.paid_until ? formatDate(c.paid_until) : "—"}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {c.last_payment ? (
                          <>
                            <span className="font-semibold tabular-nums text-slate-800 dark:text-white">{money(c.last_payment.amount, c.last_payment.currency)}</span>
                            <span className="block text-xs text-slate-500 dark:text-slate-400">
                              {formatDate(c.last_payment.paid_on)} · {c.last_payment.months === 1 ? "1 month" : `${c.last_payment.months} months`}
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-400">None yet</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`${PATHS.platform.clinics.subscription(c.id)}#record-payment`}
                          aria-label={`Record a payment for ${c.name}`}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <HiOutlinePlus aria-hidden="true" className="h-3.5 w-3.5" />
                          Record payment
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            hrefForPage={(p) => PATHS.platform.billing({ status: tabStatus, search, page: p })}
            itemLabel={data.total === 1 ? "clinic" : "clinics"}
          />

          {/* Latest payments */}
          <section className={`${card} overflow-x-auto`}>
            <h2 className="border-b border-slate-200 px-5 py-4 font-bold text-slate-800 dark:border-slate-800 dark:text-white">Latest payments</h2>
            {data.recent_payments.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">No payments recorded yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.recent_payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3.5 text-sm">
                    <span className="min-w-0">
                      {p.clinic ? (
                        <Link href={PATHS.platform.clinics.subscription(p.clinic.id)} className="font-semibold text-slate-800 hover:text-primary dark:text-white">
                          {p.clinic.name}
                        </Link>
                      ) : (
                        <span className="font-semibold text-slate-500">Deleted clinic</span>
                      )}
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        {p.method} · {p.months === 1 ? "1 month" : `${p.months} months`}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block font-semibold tabular-nums text-slate-800 dark:text-white">{money(p.amount, p.currency)}</span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">{formatDate(p.paid_on)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
