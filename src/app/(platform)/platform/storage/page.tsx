import Link from "next/link";
import { redirect } from "next/navigation";
import { HiOutlineMagnifyingGlass, HiXMark } from "react-icons/hi2";
import { serverApiFetch } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { DEFAULT_PAGE_SIZE } from "@/types/pagination";
import { totalPages } from "@/lib/pagination";
import { formatBytes, limitMbToGb, mbToBytes, usedRatio } from "@/lib/storage-size";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { FilterForm } from "@/components/ui/filter-form";
import { Pagination } from "@/components/ui/pagination";
import { StorageLimitForm } from "@/components/platform/storage-limit-form";
import { updateStorageLimitAction } from "@/actions/update-storage-limit";
import type { ClinicStorageRow, PlatformStorageResponse } from "@/types/storage";

const card = "rounded-xl glass-card";
const PAGE_SIZE = DEFAULT_PAGE_SIZE;

const STATE: Record<ClinicStorageRow["state"], { label: string; tone: "green" | "amber" | "red" | "gray" }> = {
  ok: { label: "OK", tone: "green" },
  almost_full: { label: "Almost full", tone: "amber" },
  full: { label: "Full", tone: "red" },
  unlimited: { label: "No limit", tone: "gray" },
};

/** A thin bar of the used share of the limit (none without a limit). */
function UsageBar({ row }: { row: ClinicStorageRow }) {
  const ratio = usedRatio({ usedBytes: row.used_bytes, limitMb: row.limit_mb });
  if (ratio === null) return null;
  return (
    <div className="mt-1.5 h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" aria-hidden="true">
      <div
        className={cn("h-full rounded-full", row.state === "full" ? "bg-rose-500" : row.state === "almost_full" ? "bg-amber-500" : "bg-primary")}
        style={{ width: `${Math.min(100, Math.max(ratio * 100, ratio > 0 ? 2 : 0))}%` }}
      />
    </div>
  );
}

/**
 * Server Component: Storage (SuperAdmin)
 *
 * How much of the file bucket each clinic uses (its uploaded patient
 * documents), from GET /api/platform/storage, and each clinic's limit, edited
 * inline. A clinic at its limit cannot upload more files; what is stored stays.
 */
export default async function PlatformStoragePage({ searchParams }: { searchParams: Promise<{ search?: string; page?: string }> }) {
  const sp = await searchParams;
  const search = sp.search?.trim().slice(0, 100) || undefined;
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);

  const res = await serverApiFetch(API_PATHS.platform.storage({ search, page, limit: PAGE_SIZE }));
  const data: PlatformStorageResponse | null = res.ok ? await res.json() : null;
  if (data && data.total > 0 && page > totalPages(data.total, PAGE_SIZE)) {
    redirect(PATHS.platform.storage({ search, page: totalPages(data.total, PAGE_SIZE) }));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">Storage</h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-1">
          Files each clinic uploaded (patient documents) and its limit. At the limit, a clinic can&apos;t upload more; its stored files stay.
        </p>
      </div>

      {!data ? (
        <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          Couldn&apos;t load storage. Refresh the page to try again.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className={`${card} p-5`}>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Used by all clinics</p>
              <p className="mt-2 text-3xl font-black tracking-tight tabular-nums text-slate-800 dark:text-white">{formatBytes(data.totals.used_bytes)}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{data.totals.files} file{data.totals.files === 1 ? "" : "s"}</p>
            </div>
            <div className={`${card} p-5`}>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">At or near their limit</p>
              <p className="mt-2 text-3xl font-black tracking-tight tabular-nums text-slate-800 dark:text-white">
                {data.totals.clinics_full + data.totals.clinics_almost_full}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {data.totals.clinics_full} full, {data.totals.clinics_almost_full} above 80%
              </p>
            </div>
            <div className={`${card} p-5`}>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Clinics without a limit</p>
              <p className="mt-2 text-3xl font-black tracking-tight tabular-nums text-slate-800 dark:text-white">{data.totals.clinics_without_limit}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">They can upload without limit</p>
            </div>
          </div>

          <FilterForm
            key={search ?? ""}
            action={PATHS.platform.storage()}
            field="search"
            initialValue={search}
            submitLabel="Search"
            trailing={
              search && (
                <Link
                  href={PATHS.platform.storage()}
                  aria-label="Reset search"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <HiXMark aria-hidden="true" className="h-4 w-4" />
                  Reset
                </Link>
              )
            }
          >
            <label htmlFor="storage-search" className="sr-only">
              Search clinics by name
            </label>
            <div className="relative flex-1">
              <HiOutlineMagnifyingGlass aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="storage-search"
                name="search"
                type="search"
                defaultValue={search}
                placeholder="Search clinics by name"
                className="block h-9 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-sm font-medium text-slate-800 placeholder-slate-400 hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </FilterForm>

          <section className={`${card} overflow-x-auto`}>
            {data.clinics.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">{search ? "No clinic matches this search." : "No clinics yet."}</p>
            ) : (
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Clinic</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Used</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Files</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Limit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.clinics.map((row) => (
                    <tr key={row.id} className="align-middle">
                      <td className="px-5 py-3.5">
                        <Link href={PATHS.platform.clinics.edit(row.id)} className="font-semibold text-slate-800 hover:text-primary dark:text-white">
                          {row.name}
                        </Link>
                        <span className="block text-xs text-slate-500 dark:text-slate-400">{row.clinic_type}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="font-semibold tabular-nums text-slate-800 dark:text-white">{formatBytes(row.used_bytes)}</span>
                        {row.limit_mb !== null && (
                          <span className="text-slate-500 dark:text-slate-400"> of {formatBytes(mbToBytes(row.limit_mb))}</span>
                        )}
                        <UsageBar row={row} />
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-slate-600 dark:text-slate-300">{row.files}</td>
                      <td className="px-5 py-3.5">
                        <Badge tone={STATE[row.state].tone}>{STATE[row.state].label}</Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <StorageLimitForm action={updateStorageLimitAction.bind(null, row.id)} limitGb={limitMbToGb(row.limit_mb)} clinicName={row.name} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} hrefForPage={(p) => PATHS.platform.storage({ search, page: p })} itemLabel={data.total === 1 ? "clinic" : "clinics"} />
        </>
      )}
    </div>
  );
}
