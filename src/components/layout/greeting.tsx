"use client";

import { useSyncExternalStore } from "react";

const noChange = () => () => {};

/** "Good morning" before 12:00, "Good afternoon" before 18:00, then "Good evening" (the user's own clock). */
function partOfDay(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * The top bar's greeting, from the time on the user's device. The server
 * doesn't know it, so the page first says "Hello" and the browser swaps in
 * the right part of the day (no hydration mismatch).
 */
export function Greeting({ firstName }: { firstName: string }) {
  const greeting = useSyncExternalStore(noChange, partOfDay, () => "Hello");
  return (
    <>
      {greeting}, {firstName}
    </>
  );
}
