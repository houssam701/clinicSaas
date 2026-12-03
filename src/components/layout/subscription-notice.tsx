import { HiOutlineInformationCircle, HiOutlineLockClosed } from "react-icons/hi2";
import { formatDate } from "@/lib/patient-format";
import type { SubscriptionStatus } from "@/lib/subscription";
import { SUPPORT_EMAIL } from "@/config/support";
import { daysText } from "@/components/platform/subscription-badge";
import { cn } from "@/lib/utils";

const supportLink = (
  <a href={`mailto:${SUPPORT_EMAIL}`} className="break-all font-semibold underline underline-offset-2 hover:no-underline">
    {SUPPORT_EMAIL}
  </a>
);

/**
 * The clinic's BienSync subscription, at the top of every clinic page:
 *   - ending within a week: an amber notice, for its admins only
 *   - ended: the clinic is read-only (see isReadOnly); a red notice for
 *     everyone, saying why nothing can be changed and who can renew it
 * Renders nothing otherwise.
 */
export function SubscriptionNotice({ status, isAdmin }: { status: SubscriptionStatus; isAdmin: boolean }) {
  if (!status.endsOn) return null;
  const date = formatDate(status.endsOn, "long");

  if (status.state === "expired") {
    return (
      <div
        role="alert"
        className="mb-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
      >
        <HiOutlineLockClosed aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="min-w-0 space-y-1">
          <p className="font-bold">BienSync is read-only for your clinic</p>
          <p>
            The subscription ended on {date}. You can still view and download everything, but you can&apos;t add, change or
            delete anything until it is renewed.{" "}
            {isAdmin ? (
              <>Contact BienSync at {supportLink} to renew it. Everything comes back as it was.</>
            ) : (
              <>Your clinic admin can renew it by contacting BienSync at {supportLink}.</>
            )}
          </p>
        </div>
      </div>
    );
  }

  if (!isAdmin || !status.endingSoon || status.daysLeft === null) return null;
  const text =
    status.state === "trial"
      ? `Your free trial ends ${daysText(status.daysLeft)} (${date}).`
      : `Your BienSync subscription ends ${daysText(status.daysLeft)} (${date}).`;
  return (
    <p
      role="status"
      className={cn(
        "mb-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm font-medium",
        "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
      )}
    >
      <HiOutlineInformationCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="min-w-0">
        {text} After that, BienSync becomes read-only. Contact BienSync at {supportLink} to{" "}
        {status.state === "trial" ? "keep using it" : "renew it"}.
      </span>
    </p>
  );
}
