"use client";

import { ErrorScreen } from "@/components/shared/error-screen";
import { PATHS } from "@/config/path";

/** A clinic workspace page failed: shown inside the shell, so the menu still works. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen variant="inset" error={error} reset={reset} homeHref={PATHS.dashboard} homeLabel="Back to dashboard" />;
}
