"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { HiOutlineCheckCircle, HiOutlineExclamationTriangle } from "react-icons/hi2";
import { getPlanChanges, getPlanChart, getStatusChart, importStatus, onStateChange, setPlanChart } from "react-advanced-odontogram";
import { useTheme } from "@/context/theme-context";
import { saveDentalChartAction } from "@/actions/save-dental-chart";
import { ODONTOGRAM_FORMAT } from "@/config/dental-chart";
import { Button } from "@/components/ui/button";
import { formatDay, formatTime, zonedParts } from "@/lib/time-zone";
import type { DentalChartData } from "@/types/dental-chart";

// Client only: the library reads the DOM on mount
const OdontogramView = dynamic(() => import("./odontogram-view"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-sm text-slate-500">Loading the dental chart…</p>,
});

export interface DentalChartEditorProps {
  patientId: string;
  /** What to load: the saved chart, a past save, or nothing (empty mouth) */
  initialData: DentalChartData | null;
  /** The saved chart's version marker (null before the first save) */
  savedAt: string | null;
  savedBy: string | null;
  /** View only: no Edit on Patients, or looking at a past save */
  readOnly: boolean;
  /** The visit the next save belongs to, if opened from an appointment */
  appointmentId: string | null;
  /** Loaded from a past save to restore it: unsaved until the user saves */
  restoring?: boolean;
  /** The clinic's time zone, for "Saved Sat 21 Nov, 14:02" */
  zone: string;
}

/** The chart as the library holds it now ({ status, plan }); plan only if one was started. */
function currentData(): DentalChartData {
  return { status: getStatusChart(), plan: getPlanChanges().length > 0 ? getPlanChart() : null };
}

/**
 * The dental chart with saving. Loads the saved chart into the library,
 * compares against it to know about unsaved changes, saves with the button or
 * Ctrl+S, warns before leaving with unsaved changes, and handles a save by
 * someone else in between (409) without overwriting their work.
 */
export function DentalChartEditor({ patientId, initialData, savedAt, savedBy, readOnly, appointmentId, restoring, zone }: DentalChartEditorProps) {
  const zoneLabel = useCallback((iso: string) => `${formatDay(zonedParts(new Date(iso), zone).date)}, ${formatTime(iso, zone)}`, [zone]);
  const { resolvedTheme } = useTheme();
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [meta, setMeta] = useState({ savedAt, savedBy });
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "conflict"; text: string } | null>(null);
  const baseline = useRef<string>("");

  // Load the chart once the library is ready; what was loaded is the "saved" state
  const onReady = useCallback(() => {
    if (initialData) {
      importStatus(initialData.status);
      if (initialData.plan) setPlanChart(initialData.plan);
    }
    // A restored past save starts as unsaved changes against an empty baseline
    baseline.current = restoring ? "" : JSON.stringify(currentData());
    setDirty(!!restoring);
    setReady(true);
  }, [initialData, restoring]);

  // Unsaved changes = the chart differs from what was last loaded or saved
  useEffect(() => {
    if (!ready || readOnly) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onStateChange(() => {
      clearTimeout(timer);
      timer = setTimeout(() => setDirty(JSON.stringify(currentData()) !== baseline.current), 150);
    });
    return () => {
      clearTimeout(timer);
      off();
    };
  }, [ready, readOnly]);

  const save = useCallback(async () => {
    if (readOnly || saving || !dirty) return;
    setSaving(true);
    setNotice(null);
    const data = currentData();
    const result = await saveDentalChartAction(patientId, {
      data,
      format: ODONTOGRAM_FORMAT,
      appointment_id: appointmentId,
      expected_updated_at: meta.savedAt,
    });
    setSaving(false);
    if (result.ok) {
      baseline.current = JSON.stringify(data);
      setDirty(JSON.stringify(currentData()) !== baseline.current);
      setMeta({ savedAt: result.chart.updated_at, savedBy: result.chart.updated_by_name });
      setNotice({ tone: "ok", text: "Chart saved." });
    } else if (result.conflict) {
      const who = result.conflict.updated_by_name ?? "Someone";
      const when = result.conflict.updated_at ? zoneLabel(result.conflict.updated_at) : "just now";
      setNotice({ tone: "conflict", text: `${who} saved this chart (${when}) after you opened it. Your changes were not saved, so theirs are not overwritten.` });
    } else {
      setNotice({ tone: "error", text: result.error });
    }
  }, [readOnly, saving, dirty, patientId, appointmentId, meta.savedAt, zoneLabel]);

  // Ctrl+S / Cmd+S saves
  useEffect(() => {
    if (readOnly) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [readOnly, save]);

  // Leaving with unsaved changes: the browser asks on reload/close; links ask here
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download") || link.closest(".biensync-odontogram")) return;
      if (!window.confirm("You have unsaved changes on the dental chart. Leave without saving?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  return (
    <div className="space-y-3">
      {!readOnly && (
        <div className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-300/50 dark:border-slate-800/80 bg-white/95 dark:bg-slate-900/95 px-4 py-3 backdrop-blur">
          <p className="text-sm text-slate-600 dark:text-slate-300" aria-live="polite">
            {dirty ? (
              <span className="font-semibold text-amber-700 dark:text-amber-400">Unsaved changes</span>
            ) : meta.savedAt ? (
              <>
                Saved <span className="font-semibold text-slate-800 dark:text-white">{zoneLabel(meta.savedAt)}</span>
                {meta.savedBy && <> by {meta.savedBy}</>}
              </>
            ) : (
              "Not saved yet"
            )}
          </p>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-400 sm:inline">Ctrl+S</span>
            <Button type="button" variant="primary" size="md" onClick={() => void save()} isLoading={saving} loadingText="Saving..." disabled={!dirty || !ready}>
              Save chart
            </Button>
          </div>
        </div>
      )}

      {notice && (
        <p
          role={notice.tone === "ok" ? "status" : "alert"}
          className={
            notice.tone === "ok"
              ? "flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
          }
        >
          {notice.tone === "ok" ? (
            <HiOutlineCheckCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          ) : (
            <HiOutlineExclamationTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>
            {notice.text}
            {notice.tone === "conflict" && (
              <>
                {" "}
                <button type="button" onClick={() => window.location.reload()} className="font-bold underline">
                  Load their version
                </button>
              </>
            )}
          </span>
        </p>
      )}

      <OdontogramView darkMode={resolvedTheme === "dark"} readOnly={readOnly} onReady={onReady} />
    </div>
  );
}
