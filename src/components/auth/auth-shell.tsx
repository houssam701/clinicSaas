import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/shared/Logo";
import { PATHS } from "@/config/path";

/**
 * Layout of the signed-out pages (sign in, forgot password, reset password).
 * One centered card on the app canvas. Behind it, a faint appointment-calendar
 * grid (hour rows, day columns) that fades out toward the edges
 * (.auth-canvas in globals.css). Works in light and dark mode.
 */
export function AuthShell({
  heading,
  title,
  subtitle,
  children,
}: {
  /** Screen-reader page heading, e.g. "Sign in to BienSync" */
  heading: string;
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="auth-canvas relative isolate flex min-h-dvh flex-col bg-bgColor dark:bg-slate-950">
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
        <div className="auth-card-in w-full max-w-[26rem]">
          <h1 className="sr-only">{heading}</h1>
          <div className="mb-7 flex justify-center">
            <Logo size="lg" href={PATHS.home} />
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-8 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-12px_rgba(38,98,240,0.18)] sm:px-9 sm:py-10 dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_12px_40px_-12px_rgba(0,0,0,0.6)]">
            <div className="mb-7 text-center">
              <p className="text-[1.625rem] font-bold leading-tight tracking-tight text-slate-900 dark:text-white">{title}</p>
              <p className="mx-auto mt-2 max-w-xs text-[0.9375rem] leading-relaxed text-slate-500 dark:text-slate-400">{subtitle}</p>
            </div>
            {children}
          </div>
        </div>
      </main>

      <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 pb-6 text-xs text-slate-400 dark:text-slate-500">
        <span>&copy; {new Date().getFullYear()} BienSync</span>
        <Link href={PATHS.licenses} className="hover:text-primary hover:underline focus-visible:text-primary focus-visible:underline focus:outline-none">
          Open-source licenses
        </Link>
      </footer>
    </div>
  );
}
