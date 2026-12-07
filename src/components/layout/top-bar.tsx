import { ThemeMenu } from "@/components/layout/theme-menu";
import { ROLE_LABEL } from "@/config/roles";
import { brandFont } from "@/config/fonts";
import type { UserRole } from "@/types/users";

/** Who is signed in, as shown in the top bar. */
export interface ShellUser {
  /** For the one-time welcome after signing in */
  firstName: string;
  /** Full name, capitalized */
  name: string;
  role: UserRole;
  /** Where they are working: the clinic's name, or the platform */
  place: string;
}

/**
 * Top of every signed-in page: the clinic's name (brand typeface) and, below
 * it, the user's role and name; holds the theme menu.
 */
export function TopBar({ user }: { user?: ShellUser }) {
  return (
    <header data-app-topbar className="glass-card lg:glass-bar mt-4 mb-6 flex items-center justify-between gap-4 rounded-2xl px-4 py-3 sm:mt-6 sm:px-5 lg:sticky lg:top-4 lg:z-20 lg:mt-6">
      <div className="min-w-0">
        {user && (
          <>
            <p className={`${brandFont.className} truncate text-lg leading-tight tracking-tight text-primary dark:text-primary-400`}>
              {user.place}
            </p>
            <p className="mt-0.5 flex min-w-0 items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <span className="shrink-0">{ROLE_LABEL[user.role]}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{user.name}</span>
            </p>
          </>
        )}
      </div>
      <ThemeMenu />
    </header>
  );
}
