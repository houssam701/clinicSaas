import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { ClinicHealth } from "@/lib/clinic-health";

const LABEL: Record<ClinicHealth["state"], { label: string; tone: BadgeTone }> = {
  active: { label: "Active", tone: "green" },
  quiet: { label: "Quiet", tone: "amber" },
  never_used: { label: "Never used", tone: "gray" },
};

/**
 * Whether a clinic is using BienSync: Active (green), Quiet (amber, with how
 * long), Never used (gray: no patient or appointment yet).
 */
export function HealthBadge({ health }: { health: ClinicHealth }) {
  const { label, tone } = LABEL[health.state];
  return (
    <span className="inline-flex flex-col">
      <Badge tone={tone}>{label}</Badge>
      {health.state === "quiet" && health.daysSince !== null && (
        <span className="ml-3.5 text-xs text-slate-500 dark:text-slate-400">nothing for {health.daysSince} days</span>
      )}
    </span>
  );
}
