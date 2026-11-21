"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { HiOutlineArrowsPointingIn, HiOutlineArrowsPointingOut } from "react-icons/hi2";

/** Remembered per browser: a dentist who likes the wide view keeps it. */
const STORAGE_KEY = "biensync_chart_expanded";
const EVENT = "biensync-chart-expanded";

const read = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
};
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};
const write = (on: boolean) => {
  try {
    localStorage.setItem(STORAGE_KEY, on ? "1" : "0");
  } catch {
    // storage blocked: the view still switches for this visit
  }
  window.dispatchEvent(new Event(EVENT));
};

/**
 * "Expand" on the dental chart: hides the app sidebar and the welcome bar
 * (html[data-chart-expanded], see odontogram-theme.css) so the chart gets
 * the whole width. Esc or the button again goes back. Leaving the page
 * always restores the normal layout.
 */
export function ExpandToggle() {
  const expanded = useSyncExternalStore(subscribe, read, () => false);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-chart-expanded", expanded);
  }, [expanded]);

  // Never leave the rest of the app without its sidebar
  useEffect(() => () => document.documentElement.removeAttribute("data-chart-expanded"), []);

  const toggle = useCallback(() => write(!expanded), [expanded]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      // Esc closes the library's own popups first; only a plain Esc on the page collapses.
      // (The library keeps hidden dialog elements around, so only visible ones count.)
      const openPopup = [...document.querySelectorAll<HTMLElement>(".odon-modal, .modal-backdrop, [role=dialog]")].some(
        (el) => el.offsetParent !== null || getComputedStyle(el).position === "fixed" && getComputedStyle(el).display !== "none" && el.getClientRects().length > 0
      );
      if (e.key === "Escape" && !openPopup) write(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  const Icon = expanded ? HiOutlineArrowsPointingIn : HiOutlineArrowsPointingOut;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={expanded}
      title={expanded ? "Back to the normal view (Esc)" : "Give the chart the whole screen"}
      className="hidden lg:inline-flex items-center gap-2 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 shadow-xs hover:border-primary/40 hover:bg-primary/5 hover:text-primary focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 transition-colors"
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
      {expanded ? "Normal view" : "Expand"}
    </button>
  );
}
