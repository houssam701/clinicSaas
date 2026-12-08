"use client";

import { ErrorScreen } from "@/components/shared/error-screen";
import { PATHS } from "@/config/path";

/** Errors outside the dashboard and platform pages (including their layouts). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen error={error} reset={reset} homeHref={PATHS.home} />;
}
