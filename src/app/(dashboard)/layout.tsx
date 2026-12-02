import type { Metadata } from "next";
import { capitalizeName, personName } from "@/lib/person-name";
import { cookies } from "next/headers";
import { WELCOME_COOKIE } from "@/config/welcome";
import { ThemeProvider } from "@/context/theme-context";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { clinicNavigationFor } from "@/config/navigation";
import { loadMyAccess } from "@/lib/access-page";
import { requirePageRole } from "@/services/page-guard";
import { UserRole } from "@/types/users";
import type { ShellUser } from "@/components/layout/top-bar";
import { SubscriptionNotice } from "@/components/layout/subscription-notice";
import { platformToday, subscriptionStatus } from "@/lib/subscription";

export const metadata: Metadata = {
  title: "BienSync",
  description: "Patients, appointments and finances for your clinic.",
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePageRole([UserRole.Admin, UserRole.Staff]);

  // Module links follow the user's access; Team appears for Admins who can see staff or other admins
  const [access, cookieStore] = await Promise.all([loadMyAccess(), cookies()]);
  const showTeam =
    access?.me.role === UserRole.Admin && (access.grid.Staff.can_view || access.grid.Admins.can_view);

  // The clinic's subscription: ending soon (admins) or ended, read-only (everyone)
  const subscription = access?.clinic ? subscriptionStatus(access.clinic, platformToday()) : null;

  const user: ShellUser | null = access && {
    firstName: capitalizeName(access.me.first_name),
    name: personName(access.me),
    role: access.me.role as UserRole,
    place: access.clinic?.name ?? "Your clinic",
  };

  return (
    <ThemeProvider defaultTheme="light">
      <DashboardShell
        config={clinicNavigationFor({ grid: access?.grid, showTeam })}
        user={user ?? undefined}
        showWelcome={cookieStore.has(WELCOME_COOKIE)}
        notice={subscription && <SubscriptionNotice status={subscription} isAdmin={access?.me.role === UserRole.Admin} />}
      >
        {children}
      </DashboardShell>
    </ThemeProvider>
  );
}
