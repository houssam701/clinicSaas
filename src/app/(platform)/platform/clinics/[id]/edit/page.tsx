import Link from "next/link";
import { notFound } from "next/navigation";
import { serverApiFetch } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { BackLink } from "@/components/ui/back-link";
import { ClinicForm } from "@/components/platform/clinic-form";
import { updateClinicAction } from "@/actions/update-clinic";
import type { ClinicModel, ClinicType } from "@/types/clinics";
import { currencyOptions, timeZoneOptions } from "@/lib/clinic-options";
import { SubscriptionBadge } from "@/components/platform/subscription-badge";
import { platformToday, subscriptionStatus } from "@/lib/subscription";

/**
 * Server Component: Edit Clinic
 *
 * Loads the clinic (GET /api/clinics/[id]). The form submits to
 * PATCH /api/clinics/[id] via updateClinicAction.
 */
export default async function EditClinicPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const clinicRes = await serverApiFetch(API_PATHS.clinics.detail(id));
  // Only a missing clinic is "not found"; a 401, 403 or 500 shows the error page
  if (clinicRes.status === 404) notFound();
  if (!clinicRes.ok) throw new Error("Could not load clinic");
  const { clinic }: { clinic: ClinicModel } = await clinicRes.json();

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <BackLink href={PATHS.platform.clinics.list()}>Back to clinics</BackLink>
        <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">
          Edit {clinic.name}
        </h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-1">
          Update the clinic&apos;s name or type.
        </p>
      </div>

      <div className="rounded-xl glass-card p-6 sm:p-8">
        <ClinicForm
          mode="edit"
          action={updateClinicAction.bind(null, clinic.id)}
          initialValues={{ name: clinic.name, clinic_type: clinic.clinic_type as ClinicType, timezone: clinic.timezone, currency: clinic.currency }}
          timeZones={timeZoneOptions(clinic.timezone)}
          currencies={currencyOptions(clinic.currency)}
        />
      </div>

      <Link
        href={PATHS.platform.clinics.subscription(clinic.id)}
        className="rounded-xl glass-card flex flex-wrap items-center justify-between gap-3 px-6 py-4 hover:border-primary/40 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
      >
        <span>
          <span className="block text-sm font-bold text-slate-700 dark:text-slate-200">Subscription &amp; payments</span>
          <span className="block text-xs text-slate-500 dark:text-slate-400">Trial, paid-until date and the payments recorded</span>
        </span>
        <SubscriptionBadge status={subscriptionStatus(clinic, platformToday())} />
      </Link>
    </div>
  );
}
