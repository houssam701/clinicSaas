import type { NavigationConfig, NavItem } from "@/types/navigation";
import type { PermissionGrid } from "@/config/permissions";
import { PATHS } from "@/config/path";

export const navigationConfig: NavigationConfig = {
  brand: {
    name: "BienSync",
    logoStart: "Bien",
    logoEnd: "Sync",
    href: PATHS.dashboard,
  },
  mainNav: [
    {
      id: "dashboard",
      label: "Dashboard",
      href: PATHS.dashboard,
      icon: "dashboard",
      exact: true,
    },
    {
      id: "appointments",
      label: "Appointments",
      href: PATHS.appointments.list(),
      icon: "appointments",
      module: "Appointments",
    },
    {
      id: "patients",
      label: "Patients",
      href: PATHS.patients.list(),
      icon: "patients",
      module: "Patients",
    },
    {
      id: "finances",
      label: "Finances",
      href: PATHS.finances.list(),
      icon: "finances",
      module: "Finances",
    },
    {
      id: "reports",
      label: "Reports",
      href: PATHS.reports(),
      icon: "reports",
      module: "Reports",
    },
  ],
  bottomNav: [
    {
      id: "settings",
      label: "Settings",
      href: PATHS.settings(),
      icon: "settings",
      module: "Settings",
    },
    {
      id: "activity",
      label: "Activity",
      href: PATHS.activity(),
      icon: "activity",
      module: "Activity",
    },
    {
      id: "account",
      label: "Account",
      href: PATHS.account(),
      icon: "account",
    },
  ],
};
/** Shown only to Admins who can see staff or admins (see clinicNavigationFor). */
export const teamNavItem: NavItem = {
  id: "team",
  label: "Team",
  href: PATHS.team.list(),
  icon: "team",
};

/**
 * The clinic sidebar for the signed-in user: links tied to a module are kept
 * only when they can view it (in both lists), and Team is added first in the
 * bottom list when allowed. Without a grid (it could not be loaded) only the
 * items without a module show.
 */
export function clinicNavigationFor({
  grid,
  showTeam,
}: {
  grid: PermissionGrid | undefined;
  showTeam: boolean;
}): NavigationConfig {
  const canSee = (item: NavItem) => !item.module || !!grid?.[item.module].can_view;
  return {
    ...navigationConfig,
    mainNav: navigationConfig.mainNav.filter(canSee),
    bottomNav: [...(showTeam ? [teamNavItem] : []), ...navigationConfig.bottomNav.filter(canSee)],
  };
}
