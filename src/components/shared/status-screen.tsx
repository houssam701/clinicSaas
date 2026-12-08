import type { ReactNode } from "react";
import { Logo } from "@/components/shared/Logo";
import { PATHS } from "@/config/path";
import { cn } from "@/lib/utils";

/** Primary action on a status screen (a <Link> or a <button>). */
export const STATUS_PRIMARY_ACTION =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-primary to-blue-700 shadow-[0_1px_2px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_3px_8px_-2px_rgba(38,98,240,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] active:translate-y-0 focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/30";

/** Secondary action on a status screen (a <Link> or a <button>). */
export const STATUS_SECONDARY_ACTION =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all duration-150 hover:border-primary/40 hover:bg-primary/5 hover:text-primary focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-white";

export interface StatusScreenProps {
  /** Big faint code above the title, e.g. "404" */
  code?: string;
  /** react-icons glyph shown in the badge */
  icon: ReactNode;
  title: string;
  message: ReactNode;
  /** Buttons / links, styled with STATUS_PRIMARY_ACTION / STATUS_SECONDARY_ACTION */
  actions?: ReactNode;
  /** Small print under the actions (e.g. an error reference) */
  footnote?: ReactNode;
  /**
   * "page": a full screen of its own (no shell), on the signed-out canvas with the logo.
   * "inset": inside the dashboard / platform shell, as a glass card.
   */
  variant?: "page" | "inset";
}

/** The 404 and error screens: one centered message with a way out. */
export function StatusScreen({ code, icon, title, message, actions, footnote, variant = "page" }: StatusScreenProps) {
  const body = (
    <div className="flex flex-col items-center text-center">
      {code && (
        <p aria-hidden="true" className="select-none text-6xl font-extrabold leading-none tracking-tight text-primary/15 sm:text-7xl dark:text-primary/25">
          {code}
        </p>
      )}
      <span className={cn("flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary dark:bg-primary/20", code && "-mt-6")}>
        {icon}
      </span>
      <h1 className="mt-5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">{title}</h1>
      <p className="mx-auto mt-2 max-w-sm text-[0.9375rem] leading-relaxed text-slate-500 dark:text-slate-400">{message}</p>
      {actions && (
        <div className="mt-7 flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row sm:justify-center">{actions}</div>
      )}
      {footnote && <p className="mt-6 text-xs text-slate-400 dark:text-slate-500">{footnote}</p>}
    </div>
  );

  if (variant === "inset") {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center py-8">
        <div className="w-full max-w-lg rounded-xl glass-card px-6 py-10 sm:px-10 sm:py-12">{body}</div>
      </div>
    );
  }

  return (
    <div className="auth-canvas relative isolate flex min-h-dvh flex-col bg-bgColor dark:bg-slate-950">
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
        <div className="auth-card-in w-full max-w-[28rem]">
          <div className="mb-7 flex justify-center">
            <Logo size="lg" href={PATHS.home} />
          </div>
          <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-10 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-12px_rgba(38,98,240,0.18)] sm:px-9 dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_12px_40px_-12px_rgba(0,0,0,0.6)]">
            {body}
          </div>
        </div>
      </main>
      <footer className="px-4 pb-6 text-center text-xs text-slate-400 dark:text-slate-500">
        &copy; {new Date().getFullYear()} BienSync
      </footer>
    </div>
  );
}
