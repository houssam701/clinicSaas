"use client";

import { useEffect } from "react";
import { OdontogramShell, destroyOdontogram, disablePersistence } from "react-advanced-odontogram";
// The library's stylesheet minus its page-wide rules (see scripts/build-odontogram-css.mjs)
import "@/styles/vendor/odontogram.css";
// BienSync's look and the hidden library controls (scoped to the chart)
import "@/styles/odontogram-theme.css";

export interface OdontogramViewProps {
  darkMode: boolean;
  readOnly: boolean;
  /** Called once the library has mounted (its state can be loaded then) */
  onReady?: () => void;
}

/**
 * The only place that renders react-advanced-odontogram (MIT). Loaded on the
 * client only (it reads the DOM on mount) and one per page (its state is
 * global). Never stores charts in the browser: patient data stays on the server.
 */
export default function OdontogramView({ darkMode, readOnly, onReady }: OdontogramViewProps) {
  useEffect(() => {
    disablePersistence();
    // The shell (a child) has mounted by now, so its engine exists
    onReady?.();
    return () => destroyOdontogram(); // free its global state when leaving the page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="biensync-odontogram">
      <OdontogramShell language="en" numberingSystem="FDI" darkMode={darkMode} readOnly={readOnly} enableNotes />
    </div>
  );
}
