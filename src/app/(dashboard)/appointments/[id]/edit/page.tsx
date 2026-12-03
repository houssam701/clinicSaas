import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { serverApiFetch } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { loadMyAccess } from "@/lib/access-page";
import { formatDay, formatTime, zonedParts } from "@/lib/time-zone";
import { patientName } from "@/lib/patient-format";
import { safeAppointmentsBack, withSavedNotice } from "@/config/appointments-view";
import { BackLink } from "@/components/ui/back-link";
import { DeleteButton } from "@/components/ui/delete-button";
import { AppointmentForm } from "@/components/appointments/appointment-form";
import { StatusButtons } from "@/components/appointments/status-buttons";
import { STATUS_STYLE } from "@/components/appointments/status-style";
import { updateAppointmentAction } from "@/actions/update-appointment";
import { UNASSIGNED } from "@/lib/appointment-form";
import { deleteAppointmentAction } from "@/actions/delete-appointment";
import {
  APPOINTMENT_STATUS_LABELS,
  AppointmentStatus,
  type AppointmentStaffMember,
  type AppointmentWithPeople,
} from "@/types/appointments";
import {
  HiOutlineBanknotes,
  HiOutlineBellAlert,
  HiOutlinePrinter,
  HiOutlineSquares2X2,
  HiOutlineUser,
} from "react-icons/hi2";
import { formatMoney, fromCents, sumCents, toCents } from "@/lib/money";
import { RecordPaymentForm } from "@/components/finances/record-payment-form";
import { recordVisitPaymentAction } from "@/actions/record-visit-payment";
import { PAYMENT_METHOD_LABELS, type InvoiceSummary, type PaymentMethod, type VisitPayment } from "@/types/invoices";
import { Badge } from "@/components/ui/badge";
import { ClinicType } from "@/types/clinics";

const card = "rounded-xl glass-card";
const patientLink =
  "inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 shadow-xs hover:border-primary/40 hover:bg-primary/5 hover:text-primary focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 transition-colors";

/**
 * Server Component: Appointment
 *
 * Opened from the calendar or list. Shows the appointment with its status
 * actions; users with can_edit get the edit form, others a read-only summary.
 * ?back= is the calendar or list page to return to.
 */
export default async function AppointmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ back?: string }>;
}) {
  const [{ id }, { back: backParam }] = await Promise.all([params, searchParams]);
  const back = safeAppointmentsBack(backParam, PATHS.appointments.list());

  const [access, apptRes, staffRes] = await Promise.all([
    loadMyAccess(),
    serverApiFetch(API_PATHS.appointments.detail(id)),
    serverApiFetch(API_PATHS.appointments.staff),
  ]);
  const can = access?.grid.Appointments;
  if (!can?.can_view) redirect(PATHS.appointments.list());
  if (!apptRes.ok) notFound();

  const { appointment }: { appointment: AppointmentWithPeople } = await apptRes.json();
  const { staff: admins = [] }: { staff?: AppointmentStaffMember[] } = staffRes.ok ? await staffRes.json() : {};
  const zone = access!.clinic?.timezone ?? "UTC";
  // Keep the current holder selectable even if they are not an admin (older bookings),
  // so saving the form never unassigns them by accident
  const staff =
    appointment.staff && !admins.some((m) => m.id === appointment.staff!.id)
      ? [...admins, { ...appointment.staff, role: "" }]
      : admins;
  const status = appointment.status as AppointmentStatus;
  const isDentistry = access!.clinic?.clinic_type === ClinicType.Dentistry;
  const canSetStatus = !!can.can_edit && status === AppointmentStatus.Scheduled;
  const canOpenPatient = !!access!.grid.Patients.can_view && !!appointment.patient;
  const patient = appointment.patient ? patientName(appointment.patient) : "Unknown patient";
  const start = zonedParts(new Date(appointment.scheduled_time), zone);
  const end = new Date(new Date(appointment.scheduled_time).getTime() + appointment.duration_minutes * 60000);

  // Money received at this visit: needs Finances create access; the patient's
  // open treatments are the places it can go (or a separate visit charge)
  const canTakePayment = !!access!.grid.Finances.can_create;
  const canSeeMoney = !!access!.grid.Finances.can_view;
  const currency = access!.clinic?.currency;
  const [openRes, visitPaymentsRes] = await Promise.all([
    canTakePayment
      ? serverApiFetch(API_PATHS.invoices.list({ patient_id: appointment.patient_id, open: 1, limit: 50 }))
      : null,
    // What was already taken at this visit
    canSeeMoney ? serverApiFetch(API_PATHS.appointments.payments(appointment.id)) : null,
  ]);
  const { invoices: openTreatments = [] }: { invoices?: InvoiceSummary[] } = openRes?.ok ? await openRes.json() : {};
  const { payments: visitPayments = [] }: { payments?: VisitPayment[] } = visitPaymentsRes?.ok ? await visitPaymentsRes.json() : {};
  const money = (amount: string) => formatMoney(toCents(amount), currency);
  const visitTotal = fromCents(sumCents(visitPayments.map((p) => p.amount)));

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <BackLink href={back}>Back to appointments</BackLink>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">{patient}</h1>
              {/* Alone beside the title, the status reads better as a tag than a dot */}
              <Badge tone={STATUS_STYLE[status].tone} variant="tag">
                {APPOINTMENT_STATUS_LABELS[status]}
              </Badge>
            </div>
            <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-1">
              {formatDay(start.date, "long")}, {formatTime(appointment.scheduled_time, zone)}–{formatTime(end, zone)} ·{" "}
              {appointment.staff ? patientName(appointment.staff) : "Unassigned"}
            </p>
            {appointment.reminder_sent_at && (
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <HiOutlineBellAlert aria-hidden="true" className="h-3.5 w-3.5" />
                Reminder emailed {formatDay(zonedParts(new Date(appointment.reminder_sent_at), zone).date)}, {formatTime(appointment.reminder_sent_at, zone)}
              </p>
            )}
          </div>

          {/* The patient's records: links beside their name, apart from the appointment's actions */}
          {canOpenPatient && (
            <nav aria-label={`${patient}'s records`} className="flex flex-wrap items-center gap-2">
              <Link href={PATHS.patients.detail(appointment.patient!.id)} className={patientLink}>
                <HiOutlineUser aria-hidden="true" className="h-4 w-4" />
                Patient file
              </Link>
              {isDentistry && (
                <Link href={PATHS.patients.dentalChart(appointment.patient!.id, { appointment: appointment.id })} className={patientLink}>
                  <HiOutlineSquares2X2 aria-hidden="true" className="h-4 w-4" />
                  Dental chart
                </Link>
              )}
            </nav>
          )}
        </div>
      </div>

      {/* What happened to the visit, then (apart) deleting it */}
      {canSetStatus || can.can_delete ? (
        <section aria-labelledby="visit-status" className={`${card} p-5 sm:p-6`}>
          <h2 id="visit-status" className="font-bold text-slate-800 dark:text-white">
            Visit status
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {canSetStatus
              ? "Once the visit is over, record how it went."
              : status === AppointmentStatus.Scheduled
                ? "Not recorded yet."
                : `${APPOINTMENT_STATUS_LABELS[status]}. A finished appointment can't change status.`}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {canSetStatus && <StatusButtons appointmentId={appointment.id} patient={patient} size="md" />}
            {can.can_delete && (
              <div className="ml-auto">
                <DeleteButton
                  size="md"
                  action={deleteAppointmentAction.bind(null, appointment.id)}
                  itemName={`appointment with ${patient}`}
                  title="Delete this appointment?"
                  description="To keep a record, cancel it instead. This cannot be undone."
                  confirmLabel="Delete appointment"
                  redirectTo={back}
                />
              </div>
            )}
          </div>
        </section>
      ) : null}

      {/* Money received at this visit */}
      {canTakePayment && appointment.patient && (
        <section className={`${card} p-6 sm:p-8`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold text-slate-800 dark:text-white">
              <HiOutlineBanknotes aria-hidden="true" className="h-5 w-5 text-primary" />
              Payment received
            </h2>
            <Link
              href={PATHS.finances.new({ patient: appointment.patient_id, appointment: appointment.id, back: PATHS.appointments.edit(appointment.id) })}
              className="text-sm font-semibold text-primary hover:underline"
            >
              + New treatment for this patient
            </Link>
          </div>
          <RecordPaymentForm
            action={recordVisitPaymentAction.bind(null, appointment.id, appointment.patient_id)}
            balance=""
            balanceLabel=""
            currency={currency}
            submitLabel="Save payment"
            treatments={openTreatments.map((inv) => ({
              id: inv.id,
              label: `${inv.title ?? "Treatment"} · ${money(inv.balance)} left`,
              balance: inv.balance,
              balanceLabel: money(inv.balance),
            }))}
          />
        </section>
      )}

      {/* Money already taken at this visit */}
      {canSeeMoney && visitPayments.length > 0 && (
        <section className={card}>
          <h2 className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-6 py-4 font-bold text-slate-800 dark:text-white">
            Payments at this visit
            <span className="text-sm font-semibold tabular-nums text-slate-500 dark:text-slate-400">Total {money(visitTotal)}</span>
          </h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {visitPayments.map((payment) => (
              <li key={payment.id} className="flex items-center gap-4 px-6 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold tabular-nums text-slate-800 dark:text-white">{money(payment.amount)}</span>
                  <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                    {[
                      formatTime(payment.payment_date, zone),
                      PAYMENT_METHOD_LABELS[payment.payment_method as PaymentMethod],
                      payment.notes,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {payment.invoice && (
                  <Link
                    href={PATHS.receipt(payment.invoice.id, payment.id)}
                    target="_blank"
                    prefetch={false}
                    className="inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs hover:border-primary/40 hover:bg-primary/5 hover:text-primary focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 transition-colors"
                  >
                    <HiOutlinePrinter aria-hidden="true" className="h-3.5 w-3.5" />
                    Receipt<span className="sr-only"> (opens in a new tab)</span>
                  </Link>
                )}
                {payment.invoice && (
                  <Link
                    href={PATHS.finances.detail(payment.invoice.id)}
                    prefetch={false}
                    className="shrink-0 truncate text-sm font-semibold text-primary hover:underline"
                  >
                    {payment.invoice.title ?? "Treatment"}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {can.can_edit ? (
        <div className={`${card} p-6 sm:p-8`}>
          <AppointmentForm
            mode="edit"
            action={updateAppointmentAction.bind(null, appointment.id, withSavedNotice(back))}
            zone={zone}
            staff={staff}
            cancelHref={back}
            initialValues={{
              patient: appointment.patient ? { id: appointment.patient.id, name: patient } : null,
              user_id: appointment.user_id ?? UNASSIGNED,
              date: start.date,
              time: formatTime(appointment.scheduled_time, zone),
              duration_minutes: String(appointment.duration_minutes),
              reason_for_visit: appointment.reason_for_visit ?? "",
            }}
          />
        </div>
      ) : (
        <dl className={`${card} divide-y divide-slate-200 dark:divide-slate-800`}>
          {[
            ["Duration", `${appointment.duration_minutes} min`],
            ["With", appointment.staff ? patientName(appointment.staff) : "Unassigned"],
            ["Reason for visit", appointment.reason_for_visit || "Not given"],
          ].map(([label, value]) => (
            <div key={label} className="px-6 py-4">
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="mt-1 text-sm font-medium text-slate-800 dark:text-white">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
