import { NavigationConfig } from "@/types/navigation";
import { PATHS } from "@/config/path";

export const platformNavigationConfig: NavigationConfig = {
  brand: {
    name: "BienSync",
    logoStart: "Bien",
    logoEnd: "Sync",
    href: PATHS.platform.dashboard,
  },
  mainNav: [
    {
      id: "platform-dashboard",
      label: "Dashboard",
      href: PATHS.platform.dashboard,
      icon: "dashboard",
      exact: true,
    },
    {
      id: "platform-clinics",
      label: "Clinics",
      href: PATHS.platform.clinics.list(),
      icon: "clinics",
    },
    {
      id: "platform-users",
      label: "Users",
      href: PATHS.platform.users.list(),
      icon: "team",
    },
    {
      id: "platform-usage",
      label: "Usage",
      href: PATHS.platform.usage(),
      icon: "usage",
    },
    {
      id: "platform-billing",
      label: "Billing",
      href: PATHS.platform.billing(),
      icon: "billing",
    },
    {
      id: "platform-storage",
      label: "Storage",
      href: PATHS.platform.storage(),
      icon: "storage",
    },
    {
      id: "platform-activity",
      label: "Activity",
      href: PATHS.platform.activity(),
      icon: "activity",
    },
  ],
  bottomNav: [
    {
      id: "platform-account",
      label: "Account",
      href: PATHS.platform.account(),
      icon: "account",
    },
  ],
};
