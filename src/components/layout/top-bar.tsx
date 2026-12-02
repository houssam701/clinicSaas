import { ThemeMenu } from "@/components/layout/theme-menu";
import { Greeting } from "@/components/layout/greeting";
import { ROLE_LABEL } from "@/config/roles";
import type { UserRole } from "@/types/users";

/** Who is signed in, as shown in the top bar. */
export interface ShellUser {
  firstName: string;
  role: UserRole;
  /** Where they are working: the clinic's name, or the platform */
  place: string;
}

/**
 * Top of every signed-in page: greets the user by name (Good morning…) with their role and
 * where they are working, and holds the theme menu.
 */
export function TopBar({ user }: { user?: ShellUser }) {
  return (
    <header data-app-topbar className="glass-card lg:glass-bar mt-4 mb-6 flex items-center justify-between gap-4 rounded-2xl px-4 py-3 sm:mt-6 sm:px-5 lg:sticky lg:top-4 lg:z-20 lg:mt-6">
      <div className="min-w-0">
        {user && (
          <>
            <p className="truncate text-lg font-bold text-slate-800 dark:text-white">
              <Greeting firstName={user.firstName} />
            </p>
            <p className="mt-1 flex min-w-0 items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <span className="shrink-0">{ROLE_LABEL[user.role]}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{user.place}</span>
            </p>
          </>
        )}
      </div>
      <ThemeMenu />
    </header>
  );
}
