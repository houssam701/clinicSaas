import { Badge, type BadgeTone } from "@/components/ui/badge";
import { formatDate } from "@/lib/patient-format";
import type { SubscriptionStatus } from "@/lib/subscription";

const LABEL: Record<SubscriptionStatus["state"], { label: string; tone: BadgeTone }> = {
  trial: { label: "Trial", tone: "blue" },
  active: { label: "Paid", tone: "green" },
  expired: { label: "Expired", tone: "red" },
  none: { label: "Not set", tone: "gray" },
};

/** "in 3 days", "today", "tomorrow" */
export const daysText = (days: number) => (days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`);

/**
 * A clinic's subscription as a status: Trial / Paid / Expired / Not set, with
 * the end date. Ending within a week is the one thing that needs attention,
 * so it gets the amber tag.
 */
export function SubscriptionBadge({ status, showDate = true }: { status: SubscriptionStatus; showDate?: boolean }) {
  const { label, tone } = LABEL[status.state];
  if (status.endingSoon && status.daysLeft !== null) {
    return (
      <Badge tone="amber" variant="tag">
        {label} · ends {daysText(status.daysLeft)}
      </Badge>
    );
  }
  return (
    <span className="inline-flex flex-col">
      <Badge tone={tone}>{label}</Badge>
      {showDate && status.endsOn && (
        <span className="ml-3.5 text-xs text-slate-500 dark:text-slate-400">
          {status.state === "expired" ? "ended" : "until"} {formatDate(status.endsOn)}
        </span>
      )}
    </span>
  );
}
