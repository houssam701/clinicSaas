import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { HiOutlineArrowUturnLeft, HiOutlineCalendarDays, HiOutlineEye } from "react-icons/hi2";
import { serverApiFetch } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { loadMyAccess } from "@/lib/access-page";
import { patientName } from "@/lib/patient-format";
import { formatDay, formatTime, zonedParts } from "@/lib/time-zone";
import { isValidUuid } from "@/services/api-guard";
import { BackLink } from "@/components/ui/back-link";
import { DentalChartEditor } from "@/components/dental-chart/dental-chart-editor";
import { DentalChartHistory } from "@/components/dental-chart/dental-chart-history";
import { ExpandToggle } from "@/components/dental-chart/expand-toggle";
import { ClinicType, type ClinicModel } from "@/types/clinics";
import type { PatientModel } from "@/types/patients";
import type { AppointmentWithPeople } from "@/types/appointments";
import {
  DENTAL_CHART_VERSIONS_PAGE_SIZE,
  type DentalChartVersionSummary,
  type DentalChartVersionView,
  type DentalChartView,
} from "@/types/dental-chart";

const banner = "flex flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-3 text-sm";

/**
 * Server Component: Dental chart
 *
 * The patient's odontogram (dentistry clinics only), with saving and history.
 *   - no query:     the chart as it is now (editable with Edit on Patients)
 *   - ?version=     a past save, read-only
 *   - ?restore=     a past save loaded as unsaved changes, to review and save
 *   - ?appointment= the next save is tied to that visit
 * Uses the full page width; "Expand" hides the sidebar for more room.
 */
export default async function DentalChartPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ version?: string; restore?: string; appointment?: string; history_page?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const historyPage = Math.max(1, Math.floor(Number(query.history_page)) || 1);
  const versionId = query.version && isValidUuid(query.version) ? query.version : undefined;
  const restoreId = !versionId && query.restore && isValidUuid(query.restore) ? query.restore : undefined;
  const appointmentParam = query.appointment && isValidUuid(query.appointment) ? query.appointment : undefined;

  const [access, patientRes, chartRes, versionsRes] = await Promise.all([
    loadMyAccess(),
    serverApiFetch(API_PATHS.patients.detail(id)),
    serverApiFetch(API_PATHS.patients.dentalChart(id)),
    serverApiFetch(API_PATHS.patients.dentalChartVersions(id, { page: historyPage, limit: DENTAL_CHART_VERSIONS_PAGE_SIZE })),
  ]);
  const can = access?.grid.Patients;
  if (!can?.can_view) redirect(PATHS.patients.list());
  if (!patientRes.ok) notFound();
  if ((access!.clinic as ClinicModel | null)?.clinic_type !== ClinicType.Dentistry) notFound();
  const { patient }: { patient: PatientModel } = await patientRes.json();
  const { chart }: { chart: DentalChartView | null } = chartRes.ok ? await chartRes.json() : { chart: null };
  const { versions = [], total = 0 }: { versions?: DentalChartVersionSummary[]; total?: number } = versionsRes.ok ? await versionsRes.json() : {};
  const zone = access!.clinic?.timezone ?? "UTC";
  const when = (iso: string) => `${formatDay(zonedParts(new Date(iso), zone).date, "long")}, ${formatTime(iso, zone)}`;

  // A past save, to view or to restore
  const pastId = versionId ?? restoreId;
  let past: DentalChartVersionView | null = null;
  if (pastId) {
    const res = await serverApiFetch(API_PATHS.patients.dentalChartVersion(id, pastId));
    if (res.ok) past = (await res.json()).version;
  }
  const restoring = !!restoreId && !!past && !!can.can_edit;

  // The visit a save belongs to (only if it is this patient's and readable)
  let visit: AppointmentWithPeople | null = null;
  if (appointmentParam && access!.grid.Appointments.can_view) {
    const res = await serverApiFetch(API_PATHS.appointments.detail(appointmentParam));
    if (res.ok) {
      const { appointment }: { appointment: AppointmentWithPeople } = await res.json();
      if (appointment.patient_id === patient.id) visit = appointment;
    }
  }

  const viewingPast = !!versionId && !!past;
  const readOnly = !can.can_edit || viewingPast;

  return (
    <div data-page-width="full" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <BackLink href={PATHS.patients.detail(id)}>Back to {patientName(patient)}</BackLink>
          <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">Dental chart</h1>
          <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-1">{patientName(patient)}</p>
        </div>
        <ExpandToggle />
      </div>

      {versionId && !past && (
        <p role="alert" className={`${banner} border-amber-200 bg-amber-50 text-amber-900`}>
          This past save does not exist.
          <Link href={PATHS.patients.dentalChart(id)} className="font-semibold text-primary hover:underline">Current chart</Link>
        </p>
      )}
      {viewingPast && past && (
        <div role="status" className={`${banner} border-primary/20 bg-primary/5 text-slate-700 dark:text-slate-200`}>
          <span className="flex items-center gap-2">
            <HiOutlineEye aria-hidden="true" className="h-4 w-4 text-primary" />
            Viewing the chart as saved on <strong>{when(past.created_at)}</strong> by {past.saved_by_name}. Read only.
          </span>
          <span className="flex flex-wrap items-center gap-3">
            {can.can_edit && (
              <Link href={PATHS.patients.dentalChart(id, { restore: past.id })} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
                <HiOutlineArrowUturnLeft aria-hidden="true" className="h-4 w-4" />
                Restore this version
              </Link>
            )}
            <Link href={PATHS.patients.dentalChart(id)} className="font-semibold text-slate-600 hover:text-primary dark:text-slate-300">
              Back to the current chart
            </Link>
          </span>
        </div>
      )}
      {restoring && past && (
        <p role="status" className={`${banner} border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200`}>
          <span>
            The chart from <strong>{when(past.created_at)}</strong> is loaded. Review it, then <strong>Save chart</strong> to make it the current chart. Nothing is
            changed until you save.
          </span>
          <Link href={PATHS.patients.dentalChart(id)} className="font-semibold text-primary hover:underline">Cancel</Link>
        </p>
      )}
      {visit && !viewingPast && can.can_edit && (
        <p role="status" className={`${banner} border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200`}>
          <span className="flex items-center gap-2">
            <HiOutlineCalendarDays aria-hidden="true" className="h-4 w-4 text-primary" />
            Saves are linked to the visit on <strong>{when(visit.scheduled_time)}</strong>.
          </span>
          <Link href={PATHS.appointments.edit(visit.id)} className="font-semibold text-primary hover:underline">Open the visit</Link>
        </p>
      )}

      <DentalChartEditor
        // A new editor per mode and save: viewing and restoring the same save must not share one
        key={`${viewingPast ? "view" : restoring ? "restore" : "current"}:${pastId ?? ""}`}
        patientId={id}
        initialData={past ? past.data : chart?.data ?? null}
        savedAt={chart?.updated_at ?? null}
        savedBy={chart?.updated_by_name ?? null}
        readOnly={readOnly}
        appointmentId={visit?.id ?? null}
        restoring={restoring}
        zone={zone}
      />

      <DentalChartHistory
        patientId={id}
        versions={versions}
        total={total}
        page={historyPage}
        zone={zone}
        viewingId={viewingPast ? past?.id : undefined}
        canSeeVisits={!!access!.grid.Appointments.can_view}
      />

      <p className="text-xs text-slate-400">
        Dental chart by react-advanced-odontogram (MIT License).{" "}
        <Link href={PATHS.licenses} className="underline hover:text-primary">Open-source licenses</Link>
      </p>
    </div>
  );
}
