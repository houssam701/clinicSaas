import { redirect } from "next/navigation";
import Form from "next/form";
import { serverApiFetch } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { totalPages } from "@/lib/pagination";
import { isValidUuid } from "@/services/api-guard";
import { ActivityList } from "@/components/activity/activity-list";
import { Select } from "@/components/ui/select";
import { ACTIVITY_CATEGORIES, ACTIVITY_PAGE_SIZE, type ActivityCategory } from "@/config/activity";
import { MAX_PAGE_SIZE } from "@/types/pagination";
import type { ActivityEntry } from "@/types/activity";
import type { ClinicModel } from "@/types/clinics";

/**
 * Server Component: Platform activity (SuperAdmin)
 *
 * Every clinic's activity log plus platform actions (clinics created or
 * deleted), filtered by clinic, kind and search. Times in UTC, since the
 * clinics are in different zones. Read-only.
 */
export default async function PlatformActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ clinic_id?: string; category?: string; search?: string; page?: string }>;
}) {
  const params = await searchParams;
  const clinicId = params.clinic_id && isValidUuid(params.clinic_id) ? params.clinic_id : undefined;
  const category = params.category && params.category in ACTIVITY_CATEGORIES ? (params.category as ActivityCategory) : undefined;
  const search = params.search?.trim().slice(0, 100) || undefined;
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);

  const [res, clinicsRes] = await Promise.all([
    serverApiFetch(API_PATHS.activity({ clinic_id: clinicId, category, search, page, limit: ACTIVITY_PAGE_SIZE })),
    serverApiFetch(API_PATHS.clinics.list({ limit: MAX_PAGE_SIZE })),
  ]);
  const { entries = [], total = 0 }: { entries?: ActivityEntry[]; total?: number } = res.ok ? await res.json() : {};
  const clinics: ClinicModel[] = clinicsRes.ok ? (await clinicsRes.json()).clinics : [];
  const clinicNames = new Map(clinics.map((c) => [c.id, c.name]));
  if (res.ok && total > 0 && page > totalPages(total, ACTIVITY_PAGE_SIZE)) {
    redirect(PATHS.platform.activity({ clinic_id: clinicId, category, search, page: totalPages(total, ACTIVITY_PAGE_SIZE) }));
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">Activity</h1>
          <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-1">Every clinic, and platform changes. Times in UTC.</p>
        </div>
        <Form action={PATHS.platform.activity()} className="flex items-center gap-2">
          {category && <input type="hidden" name="category" value={category} />}
          <label htmlFor="clinic_id" className="sr-only">
            Clinic
          </label>
          <Select id="clinic_id" name="clinic_id" defaultValue={clinicId ?? ""} size="sm" wrapperClassName="w-56">
            <option value="">All clinics</option>
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <button
            type="submit"
            className="h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-primary/40 hover:text-primary"
          >
            Show
          </button>
        </Form>
      </div>
      <ActivityList
        entries={entries}
        total={total}
        page={page}
        pageSize={ACTIVITY_PAGE_SIZE}
        category={category}
        search={search}
        zone="UTC"
        loadError={!res.ok}
        hrefFor={(q) => PATHS.platform.activity({ clinic_id: clinicId, ...q })}
        action={PATHS.platform.activity()}
        hiddenFields={clinicId ? <input type="hidden" name="clinic_id" value={clinicId} /> : undefined}
        contextFor={(e) => (e.clinic_id ? clinicNames.get(e.clinic_id) ?? "Deleted clinic" : "Platform")}
      />
    </div>
  );
}
