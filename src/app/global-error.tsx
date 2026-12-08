"use client";

import "./globals.css";
import { ErrorScreen } from "@/components/shared/error-screen";
import { PATHS } from "@/config/path";

/** Last resort: the root layout itself failed, so this renders its own <html>. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <head>
        <title>Something went wrong | BienSync</title>
      </head>
      <body>
        <ErrorScreen error={error} reset={reset} homeHref={PATHS.home} />
      </body>
    </html>
  );
}
