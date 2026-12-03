import { notFound, redirect } from "next/navigation";
import { serverApiFetch } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import { SUBSCRIPTION_PAYMENTS_PAGE_SIZE } from "@/config/subscriptions";
import { BackLink } from "@/components/ui/back-link";
import { Pagination } from "@/components/ui/pagination";
import { DeleteButton } from "@/components/ui/delete-button";
import { SubscriptionBadge, daysText } from "@/components/platform/subscription-badge";
import { RecordPaymentForm } from "@/components/platform/record-payment-form";
import { TrialForm } from "@/components/platform/trial-form";
import { recordSubscriptionPaymentAction } from "@/actions/record-subscription-payment";
import { removeSubscriptionPaymentAction } from "@/actions/remove-subscription-payment";
import { updateClinicTrialAction } from "@/actions/update-clinic-trial";
import { currencyOptions } from "@/lib/clinic-options";
import { formatDate } from "@/lib/patient-format";
import { formatMoney, toCents } from "@/lib/money";
import { totalPages } from "@/lib/pagination";
import { platformToday } from "@/lib/subscription";
import type { ClinicSubscriptionResponse } from "@/types/subscriptions";

const card = "rounded-xl glass-card";

/** One sentence for where the clinic stands today. */
function statusSentence({ status }: ClinicSubscriptionResponse): string {
  const end = status.endsOn ? formatDate(status.endsOn, "long") : "";
  const when = status.daysLeft !== null ? daysText(status.daysLeft) : "";
  switch (status.state) {
    case "trial":
      return `On the free trial until ${end} (ends ${when}).`;
    case "active":
      return `Paid until ${end} (ends ${when}).`;
    case "expired":
      return `Ended on ${end}, ${Math.abs(status.daysLeft ?? 0)} day${Math.abs(status.daysLeft ?? 0) === 1 ? "" : "s"} ago. The clinic still works (warnings only); record a payment to renew.`;
    default:
      return "No trial and no payment yet. Set a trial end or record a payment.";
  }
}

/**
 * Server Component: a clinic's subscription (SuperAdmin)
 *
 * Paid outside the platform: where the clinic stands (trial, paid, expired),
 * its trial end, a form to record a payment, and the payments recorded, from
 * GET /api/clinics/[id]/subscription-payments. Nothing is ever blocked:
 * clinic admins only see a warning when it is ending or has ended.
 */
export default async function ClinicSubscriptionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);

  const res = await serverApiFetch(API_PATHS.clinics.subscriptionPayments(id, { page, limit: SUBSCRIPTION_PAYMENTS_PAGE_SIZE }));
  if (res.status === 404 || res.status === 400) notFound();
  const data: ClinicSubscriptionResponse | null = res.ok ? await res.json() : null;
  if (data && data.total > 0 && page > totalPages(data.total, SUBSCRIPTION_PAYMENTS_PAGE_SIZE)) {
    redirect(PATHS.platform.clinics.subscription(id, { page: totalPages(data.total, SUBSCRIPTION_PAYMENTS_PAGE_SIZE) }));
  }
  const today = platformToday();

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <BackLink href={PATHS.platform.clinics.list()}>Back to clinics</BackLink>
        <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">
          {data ? `${data.clinic.name}: subscription` : "Subscription"}
        </h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-1">
          Payments are made outside BienSync; record them here to move the paid-until date.
        </p>
      </div>

      {!data ? (
        <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          Couldn&apos;t load the subscription. Refresh the page to try again.
        </p>
      ) : (
        <>
          {/* Where it stands */}
          <section className={`${card} grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-start sm:p-8`}>
            <div className="min-w-0 space-y-2">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Status today</h2>
              <SubscriptionBadge status={data.status} showDate={false} />
              <p className="text-sm text-slate-700 dark:text-slate-200">{statusSentence(data)}</p>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-1 pt-2 text-sm sm:max-w-sm">
                <dt className="text-slate-500 dark:text-slate-400">Trial ends</dt>
                <dd className="font-semibold tabular-nums text-slate-800 dark:text-white">{data.clinic.trial_ends_at ? formatDate(data.clinic.trial_ends_at) : "None"}</dd>
                <dt className="text-slate-500 dark:text-slate-400">Paid until</dt>
                <dd className="font-semibold tabular-nums text-slate-800 dark:text-white">{data.clinic.paid_until ? formatDate(data.clinic.paid_until) : "Not paid yet"}</dd>
              </dl>
            </div>
            <div className="sm:w-72">
              <TrialForm action={updateClinicTrialAction.bind(null, id)} trialEndsAt={data.clinic.trial_ends_at} />
            </div>
          </section>

          {/* Record a payment */}
          <section id="record-payment" className={`${card} scroll-mt-28 p-6 sm:p-8`}>
            <h2 className="mb-5 text-lg font-bold text-slate-800 dark:text-white">Record a payment</h2>
            <RecordPaymentForm
              action={recordSubscriptionPaymentAction.bind(null, id)}
              currency={data.clinic.currency}
              currencies={currencyOptions(data.clinic.currency)}
              paidUntil={data.clinic.paid_until}
              today={today}
            />
          </section>

          {/* History */}
          <section className={`${card} overflow-x-auto`}>
            <h2 className="border-b border-slate-200 px-5 py-4 font-bold text-slate-800 dark:border-slate-800 dark:text-white">Payments</h2>
            {data.payments.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">No payments recorded yet.</p>
            ) : (
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Received</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Amount</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Covers</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Paid by</th>
                    <th scope="col" className="px-5 py-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.payments.map((p) => {
                    const amount = formatMoney(toCents(String(p.amount)), p.currency);
                    return (
                      <tr key={p.id}>
                        <td className="px-5 py-3.5 whitespace-nowrap text-slate-700 dark:text-slate-200">{formatDate(p.paid_on)}</td>
                        <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-slate-800 dark:text-white">{amount}</td>
                        <td className="px-5 py-3.5 text-slate-700 dark:text-slate-200">
                          {p.months === 1 ? "1 month" : `${p.months} months`}
                          <span className="block text-xs text-slate-500 dark:text-slate-400">
                            {formatDate(p.period_start)} – {formatDate(p.period_end)}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-700 dark:text-slate-200">
                          {p.method}
                          {p.note && <span className="block max-w-56 truncate text-xs text-slate-500 dark:text-slate-400">{p.note}</span>}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <DeleteButton
                            action={removeSubscriptionPaymentAction.bind(null, id, p.id)}
                            itemName={`the payment of ${amount} received ${formatDate(p.paid_on)}`}
                            title="Remove this payment?"
                            description={`Only for a payment recorded by mistake. Paid until goes back to the clinic's other payments. The removal is kept in the activity log.`}
                            confirmLabel="Remove payment"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
          <Pagination
            page={page}
            pageSize={SUBSCRIPTION_PAYMENTS_PAGE_SIZE}
            total={data.total}
            hrefForPage={(p) => PATHS.platform.clinics.subscription(id, { page: p })}
            itemLabel={data.total === 1 ? "payment" : "payments"}
          />
        </>
      )}
    </div>
  );
}
