"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { HiOutlineCheckCircle, HiOutlineExclamationTriangle } from "react-icons/hi2";
import { getPlanChanges, getPlanChart, getStatusChart, importStatus, onStateChange, setPlanChart } from "react-advanced-odontogram";
import { useTheme } from "@/context/theme-context";
import { saveDentalChartAction } from "@/actions/save-dental-chart";
import { ODONTOGRAM_FORMAT } from "@/config/dental-chart";
import { PATHS } from "@/config/path";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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

type SaveResult = { ok: true } | { ok: false; message: string };

/** Where the user was going when the "unsaved changes" dialog stopped them */
type LeaveTarget = { kind: "back" } | { kind: "link"; href: string; external: boolean };

/** The chart as the library holds it now ({ status, plan }); plan only if one was started. */
function currentData(): DentalChartData {
  return { status: getStatusChart(), plan: getPlanChanges().length > 0 ? getPlanChart() : null };
}

/**
 * The dental chart with saving. Loads the saved chart into the library,
 * compares against it to know about unsaved changes, saves with the button or
 * Ctrl+S, asks to save or discard before leaving with unsaved changes (links
 * and the browser's Back button), and handles a save by someone else in
 * between (409) without overwriting their work.
 */
export function DentalChartEditor({ patientId, initialData, savedAt, savedBy, readOnly, appointmentId, restoring, zone }: DentalChartEditorProps) {
  const zoneLabel = useCallback((iso: string) => `${formatDay(zonedParts(new Date(iso), zone).date)}, ${formatTime(iso, zone)}`, [zone]);
  const { resolvedTheme } = useTheme();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [meta, setMeta] = useState({ savedAt, savedBy });
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "conflict"; text: string } | null>(null);
  const baseline = useRef<string>("");
  // Leaving with unsaved changes
  const [leaveTo, setLeaveTo] = useState<LeaveTarget | null>(null);
  const [leaveSaving, setLeaveSaving] = useState(false);
  const [leaveError, setLeaveError] = useState("");
  const dirtyRef = useRef(false);
  /** A copy of this page's history entry is on top, so Back lands on it instead of leaving */
  const guardRef = useRef(false);
  const guardUrl = useRef("");
  /** The next popstate is our own removal of the guard entry */
  const ignorePopRef = useRef(false);
  /** The user chose to leave: stop asking */
  const leavingRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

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

  const save = useCallback(async (): Promise<SaveResult> => {
    if (readOnly) return { ok: false, message: "This chart is view only." };
    if (saving) return { ok: false, message: "The chart is still saving. Try again in a moment." };
    if (!dirty) return { ok: true };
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
      return { ok: true };
    }
    if (result.conflict) {
      const who = result.conflict.updated_by_name ?? "Someone";
      const when = result.conflict.updated_at ? zoneLabel(result.conflict.updated_at) : "just now";
      const text = `${who} saved this chart (${when}) after you opened it. Your changes were not saved, so theirs are not overwritten.`;
      setNotice({ tone: "conflict", text });
      return { ok: false, message: text };
    }
    setNotice({ tone: "error", text: result.error });
    return { ok: false, message: result.error };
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

  // Back button: while there are unsaved changes, a copy of this page's history
  // entry sits on top, so Back lands on it (same page) and the dialog opens
  // instead of leaving. The copy is removed again once the chart is saved.
  useEffect(() => {
    if (readOnly || !ready || leavingRef.current) return;
    if (dirty && !guardRef.current) {
      window.history.pushState(window.history.state, "", window.location.href);
      guardRef.current = true;
      guardUrl.current = window.location.href;
    } else if (!dirty && guardRef.current) {
      guardRef.current = false;
      ignorePopRef.current = true;
      window.history.back();
    }
  }, [dirty, ready, readOnly]);

  useEffect(() => {
    if (readOnly) return;
    const onPopState = () => {
      if (ignorePopRef.current) {
        ignorePopRef.current = false;
        return;
      }
      if (!guardRef.current) return;
      guardRef.current = false;
      // A jump of several pages from the history menu has already left: let it go
      if (leavingRef.current || !dirtyRef.current || window.location.href !== guardUrl.current) return;
      setLeaveError("");
      setLeaveTo({ kind: "back" });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [readOnly]);

  // Links (sidebar, Back to patient, history...) open the dialog; reload/close
  // can only get the browser's own prompt
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!leavingRef.current) e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      // Ctrl/Cmd/Shift/middle click open a new tab or window: this page stays
      if (leavingRef.current || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download") || link.closest(".biensync-odontogram")) return;
      // Paging the history keeps this chart open, unless a restore is loaded (the page link drops it)
      if (!restoring && link.closest("[data-keeps-chart]")) return;
      const url = new URL(link.href, window.location.href);
      const here = new URL(window.location.href);
      const external = url.origin !== here.origin;
      // A jump to a section of this same page
      if (!external && url.pathname === here.pathname && url.search === here.search && url.hash) return;
      e.preventDefault();
      e.stopPropagation();
      setLeaveError("");
      setLeaveTo({ kind: "link", href: external ? url.href : url.pathname + url.search + url.hash, external });
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, restoring]);

  // Go where the user was going, without asking again
  const leave = useCallback(
    (to: LeaveTarget) => {
      leavingRef.current = true;
      setLeaveTo(null);
      if (to.kind === "link") {
        if (to.external) window.location.assign(to.href);
        // Take the place of the guard entry, so Back from there returns here in one step
        else if (guardRef.current) {
          guardRef.current = false;
          router.replace(to.href);
        } else router.push(to.href);
        return;
      }
      const from = window.location.href;
      window.history.back();
      // Opened in a new tab, there is nothing to go back to: go to the patient instead
      setTimeout(() => {
        if (window.location.href === from) router.push(PATHS.patients.detail(patientId));
      }, 400);
    },
    [router, patientId],
  );

  // "Stay on this page": back to editing; after Back, the guard entry goes on top again
  const stay = useCallback(() => {
    if (leaveTo?.kind === "back" && !guardRef.current && dirtyRef.current) {
      window.history.pushState(window.history.state, "", window.location.href);
      guardRef.current = true;
      guardUrl.current = window.location.href;
    }
    setLeaveTo(null);
  }, [leaveTo]);

  const saveAndLeave = useCallback(async () => {
    if (!leaveTo) return;
    setLeaveSaving(true);
    setLeaveError("");
    // Set first, so a successful save does not remove the guard entry while leaving
    leavingRef.current = true;
    let result: SaveResult;
    try {
      result = await save();
    } catch {
      result = { ok: false, message: "The chart could not be saved. Check your connection and try again." };
    }
    setLeaveSaving(false);
    if (result.ok) leave(leaveTo);
    else {
      leavingRef.current = false;
      setLeaveError(result.message);
    }
  }, [leaveTo, save, leave]);

  return (
    <div className="space-y-3">
      {!readOnly && (
        <div className="sticky top-(--app-sticky-top) z-30 flex flex-wrap items-center justify-between gap-3 rounded-xl border glass-bar px-4 py-3">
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

      <ConfirmDialog
        open={leaveTo !== null}
        onClose={stay}
        onConfirm={() => void saveAndLeave()}
        title="Save the dental chart before leaving?"
        description="You have unsaved changes on this chart. Save them, or discard them and leave."
        tone="primary"
        cancelLabel="Stay on this page"
        secondaryLabel="Discard changes"
        onSecondary={() => leaveTo && leave(leaveTo)}
        confirmLabel="Save and leave"
        pendingLabel="Saving..."
        isPending={leaveSaving}
        error={leaveError || undefined}
      />
    </div>
  );
}
