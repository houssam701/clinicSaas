import type { Metadata } from "next";
import { ThemeProvider } from "@/context/theme-context";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { clinicNavigationFor } from "@/config/navigation";
import { loadMyAccess } from "@/lib/access-page";
import { requirePageRole } from "@/services/page-guard";
import { UserRole } from "@/types/users";

export const metadata: Metadata = {
  title: "Dashboard | BienSync Clinic OS",
  description: "Your clinic's appointments and patients at a glance.",
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePageRole([UserRole.Admin, UserRole.Staff]);

  // Modules appear only with can_view; Team for Admins who can see staff or other admins
  const access = await loadMyAccess();
  const showTeam =
    access?.me.role === UserRole.Admin && (access.grid.Staff.can_view || access.grid.Admins.can_view);

  return (
    <ThemeProvider defaultTheme="light">
      <DashboardShell config={clinicNavigationFor({ grid: access?.grid, showTeam })}>{children}</DashboardShell>
    </ThemeProvider>
  );
}
