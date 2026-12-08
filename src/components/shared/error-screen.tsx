"use client";

import { useEffect } from "react";
import Link from "next/link";
import { HiOutlineArrowPath, HiOutlineExclamationTriangle, HiOutlineHome } from "react-icons/hi2";
import { STATUS_PRIMARY_ACTION, STATUS_SECONDARY_ACTION, StatusScreen } from "@/components/shared/status-screen";

export interface ErrorScreenProps {
  error: Error & { digest?: string };
  /** Re-renders the failed segment (from the error boundary) */
  reset: () => void;
  /** Where "Go to …" leads, from PATHS */
  homeHref: string;
  homeLabel?: string;
  variant?: "page" | "inset";
}

/**
 * What every error boundary (error.tsx, global-error.tsx) shows: a short apology,
 * Try again, and a way home. The server's message is never shown (in production it
 * is hidden anyway); the digest is, so a report can be matched to the server log.
 */
export function ErrorScreen({ error, reset, homeHref, homeLabel = "Go to home", variant = "page" }: ErrorScreenProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusScreen
      variant={variant}
      icon={<HiOutlineExclamationTriangle aria-hidden="true" className="h-6 w-6" />}
      title="Something went wrong"
      message="This page could not be loaded. Try again, and if it keeps happening, let us know."
      actions={
        <>
          <Link href={homeHref} className={STATUS_SECONDARY_ACTION}>
            <HiOutlineHome aria-hidden="true" className="h-4 w-4" />
            {homeLabel}
          </Link>
          <button type="button" onClick={reset} className={STATUS_PRIMARY_ACTION}>
            <HiOutlineArrowPath aria-hidden="true" className="h-4 w-4" />
            Try again
          </button>
        </>
      }
      footnote={error.digest && <>Reference: <span className="font-mono">{error.digest}</span></>}
    />
  );
}
