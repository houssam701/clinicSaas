import Link from "next/link";
import { HiOutlineClock } from "react-icons/hi2";
import { PATHS } from "@/config/path";
import { formatDay, formatTime, zonedParts } from "@/lib/time-zone";
import { Pagination } from "@/components/ui/pagination";
import { DENTAL_CHART_VERSIONS_PAGE_SIZE, type DentalChartVersionSummary } from "@/types/dental-chart";

const card = "rounded-xl glass-card";

export interface DentalChartHistoryProps {
  patientId: string;
  versions: DentalChartVersionSummary[];
  total: number;
  page: number;
  zone: string;
  /** The past save being viewed, highlighted in the list */
  viewingId?: string;
  canSeeVisits: boolean;
}

/**
 * Every save of the chart, newest first (the first on page 1 is the chart as
 * it is now). "View" opens a past save read-only.
 */
export function DentalChartHistory({ patientId, versions, total, page, zone, viewingId, canSeeVisits }: DentalChartHistoryProps) {
  const when = (iso: string) => `${formatDay(zonedParts(new Date(iso), zone).date, "long")}, ${formatTime(iso, zone)}`;
  return (
    <section className={card} aria-labelledby="chart-history">
      <h2 id="chart-history" className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 px-5 py-4 font-bold text-slate-800 dark:text-white">
        <HiOutlineClock aria-hidden="true" className="h-5 w-5 text-primary" />
        History
        {total > 0 && <span className="text-sm font-semibold text-slate-400">{total}</span>}
      </h2>
      {versions.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-500">No saves yet. Each time the chart is saved, a copy is kept here.</p>
      ) : (
        <ol className="divide-y divide-slate-100 dark:divide-slate-800">
          {versions.map((v, i) => {
            const current = page === 1 && i === 0;
            const viewing = v.id === viewingId;
            return (
              <li key={v.id} className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 text-sm ${viewing ? "bg-primary/5" : ""}`}>
                <span className="min-w-0">
                  <span className="font-semibold text-slate-800 dark:text-white">{when(v.created_at)}</span>
                  <span className="text-slate-500 dark:text-slate-400"> · {v.saved_by_name}</span>
                  {v.appointment_id &&
                    (canSeeVisits ? (
                      <Link href={PATHS.appointments.edit(v.appointment_id)} prefetch={false} className="ml-2 text-xs font-semibold text-primary hover:underline">
                        During a visit
                      </Link>
                    ) : (
                      <span className="ml-2 text-xs text-slate-500">During a visit</span>
                    ))}
                </span>
                {current ? (
                  <Link href={PATHS.patients.dentalChart(patientId)} className="text-xs font-semibold text-slate-500 hover:text-primary">
                    Current chart
                  </Link>
                ) : viewing ? (
                  <span className="text-xs font-semibold text-primary">Viewing</span>
                ) : (
                  <Link href={PATHS.patients.dentalChart(patientId, { version: v.id })} prefetch={false} className="text-xs font-semibold text-primary hover:underline">
                    View
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {total > DENTAL_CHART_VERSIONS_PAGE_SIZE && (
        // data-keeps-chart: paging the history keeps the open chart, so leaving it does not ask to save
        <div data-keeps-chart className="border-t border-slate-200 dark:border-slate-800 px-5 py-3">
          <Pagination
            page={page}
            pageSize={DENTAL_CHART_VERSIONS_PAGE_SIZE}
            total={total}
            itemLabel={total === 1 ? "save" : "saves"}
            hrefForPage={(p) => PATHS.patients.dentalChart(patientId, { history_page: p, version: viewingId })}
          />
        </div>
      )}
    </section>
  );
}
