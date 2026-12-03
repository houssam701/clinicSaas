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
  emergency: {
    label: "Emergency",
    icon: "emergency",
    hasAlertDot: true,
    href: PATHS.emergency,
    description: "Urgent care & emergency call line",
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
      id: "doctors",
      label: "Doctors",
      href: PATHS.doctors,
      icon: "doctors",
      module: "Doctors",
    },
    {
      id: "messages",
      label: "Messages",
      href: PATHS.messages,
      icon: "messages",
      module: "Messages",
    },
    {
      id: "reviews",
      label: "Reviews",
      href: PATHS.reviews,
      icon: "reviews",
      module: "Reviews",
    },
    {
      id: "finances",
      label: "Finances",
      href: PATHS.finances,
      icon: "finances",
      module: "Finances",
    },
  ],
  bottomNav: [
    {
      id: "account",
      label: "Account",
      href: PATHS.account,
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
 * The clinic sidebar for the signed-in user: only the modules they can view
 * (the API refuses the rest anyway), and Team before Account when allowed.
 * Without a grid (it could not be loaded) only the items without a module show.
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
