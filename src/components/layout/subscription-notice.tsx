import { HiOutlineExclamationTriangle, HiOutlineInformationCircle } from "react-icons/hi2";
import { formatDate } from "@/lib/patient-format";
import type { SubscriptionStatus } from "@/lib/subscription";
import { daysText } from "@/components/platform/subscription-badge";
import { cn } from "@/lib/utils";

/**
 * The clinic's BienSync subscription, for its admins: a notice when the trial
 * or paid period ends within a week, and a stronger one once it has ended.
 * Warnings only: nothing is blocked. Renders nothing otherwise.
 */
export function SubscriptionNotice({ status }: { status: SubscriptionStatus }) {
  if (!status.endsOn) return null;
  const date = formatDate(status.endsOn, "long");

  let text: string | null = null;
  if (status.state === "expired") {
    text = `Your BienSync subscription ended on ${date}. Contact BienSync to renew it.`;
  } else if (status.endingSoon && status.daysLeft !== null) {
    text =
      status.state === "trial"
        ? `Your free trial ends ${daysText(status.daysLeft)} (${date}). Contact BienSync to keep using it.`
        : `Your BienSync subscription ends ${daysText(status.daysLeft)} (${date}). Contact BienSync to renew it.`;
  }
  if (!text) return null;

  const ended = status.state === "expired";
  const Icon = ended ? HiOutlineExclamationTriangle : HiOutlineInformationCircle;
  return (
    <p
      role="status"
      className={cn(
        "mb-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm font-medium",
        ended
          ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
          : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{text}</span>
    </p>
  );
}
