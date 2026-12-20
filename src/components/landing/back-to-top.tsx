"use client";

import { HiArrowUp } from "react-icons/hi2";

/**
 * Round "back to top" button in the bottom-right corner. It scrolls the window
 * itself (no anchor, nothing added to the address bar): smoothly through the
 * page's scroll-behavior, instantly under "reduce motion". LandingMotion shows
 * it once the hero is out of view (.is-visible) and fills its ring with the
 * reading progress (--landing-progress).
 */
export function BackToTop() {
  const goToTop = () => {
    window.scrollTo({ top: 0 });
    // The button hides at the top, so keyboard focus moves to the first link of the bar
    document.querySelector<HTMLElement>("[data-landing-nav] a")?.focus({ preventScroll: true });
  };

  return (
    <button
      type="button"
      data-back-to-top
      onClick={goToTop}
      aria-label="Back to top"
      className="landing-to-top group fixed right-4 bottom-4 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full p-0.75 shadow-[0_12px_30px_-10px_rgba(10,18,48,0.55)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300/60 sm:right-6 sm:bottom-6 sm:h-14 sm:w-14"
    >
      <span className="inline-flex h-full w-full items-center justify-center rounded-full bg-(--l-navy) text-white transition-colors duration-200 group-hover:bg-(--l-blue)">
        <HiArrowUp aria-hidden="true" className="h-5 w-5 transition-[translate] duration-200 group-hover:-translate-y-0.5" />
      </span>
    </button>
  );
}
