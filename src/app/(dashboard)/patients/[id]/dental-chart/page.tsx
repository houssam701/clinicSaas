import { notFound, redirect } from "next/navigation";
import { serverApiFetch } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { loadMyAccess } from "@/lib/access-page";
import { patientName } from "@/lib/patient-format";
import { BackLink } from "@/components/ui/back-link";
import { DentalChartTrial } from "@/components/dental-chart/dental-chart-trial";
import { ExpandToggle } from "@/components/dental-chart/expand-toggle";
import { ClinicType, type ClinicModel } from "@/types/clinics";
import type { PatientModel } from "@/types/patients";

/**
 * Server Component: Dental chart (TRIAL)
 *
 * The patient's odontogram, for dentistry clinics only. Uses the full page
 * width (data-page-width="full"), and "Expand" hides the app sidebar for even
 * more room. View access on "Patients" opens it read-only; Edit allows
 * changes. Not saved yet: this is the trial of react-advanced-odontogram.
 */
export default async function DentalChartPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [access, res] = await Promise.all([loadMyAccess(), serverApiFetch(API_PATHS.patients.detail(id))]);
  const can = access?.grid.Patients;
  if (!can?.can_view) redirect(PATHS.patients.list());
  if (!res.ok) notFound();
  if ((access!.clinic as ClinicModel | null)?.clinic_type !== ClinicType.Dentistry) notFound();
  const { patient }: { patient: PatientModel } = await res.json();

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
      <DentalChartTrial readOnly={!can.can_edit} />
    </div>
  );
}
