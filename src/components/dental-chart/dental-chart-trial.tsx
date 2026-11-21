"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { getStatusChart, importStatus, onStateChange } from "react-advanced-odontogram";
import { useTheme } from "@/context/theme-context";

// Client only: the library reads the DOM on mount
const OdontogramView = dynamic(() => import("./odontogram-view"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-sm text-slate-500">Loading the dental chart…</p>,
});

/**
 * TRIAL: the dental chart with temporary buttons to prove the chart can be
 * read out as JSON and restored (what saving to the database will use).
 * Nothing is stored yet.
 */
export function DentalChartTrial({ readOnly }: { readOnly: boolean }) {
  const { resolvedTheme } = useTheme();
  const [changes, setChanges] = useState(0);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => onStateChange(() => setChanges((n) => n + 1)), []);

  const read = () => {
    const json = JSON.stringify(getStatusChart());
    setSnapshot(json);
    setMessage(`Read the chart as JSON: ${(json.length / 1024).toFixed(1)} KB.`);
  };
  const restore = () => {
    if (!snapshot) return;
    importStatus(JSON.parse(snapshot));
    setMessage("Restored the chart from the JSON read earlier.");
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <strong>Trial</strong>
        <span>Changes seen: {changes}</span>
        <button type="button" onClick={read} data-trial="read" className="rounded border border-amber-300 bg-white px-2.5 py-1 font-semibold hover:bg-amber-100">
          Read chart (JSON)
        </button>
        <button type="button" onClick={restore} disabled={!snapshot} data-trial="restore" className="rounded border border-amber-300 bg-white px-2.5 py-1 font-semibold hover:bg-amber-100 disabled:opacity-50">
          Restore from JSON
        </button>
        {message && <span data-trial="message">{message}</span>}
      </div>
      <OdontogramView darkMode={resolvedTheme === "dark"} readOnly={readOnly} />
    </div>
  );
}
