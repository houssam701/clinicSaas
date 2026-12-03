"use client";

import React from "react";
import { Sidebar } from "./sidebar/sidebar";
import { MobileSidebar } from "./sidebar/mobile-sidebar";
import { TopBar, type ShellUser } from "./top-bar";
import { WelcomeOverlay } from "./welcome-overlay";
import { navigationConfig } from "@/config/navigation";
import type { NavigationConfig } from "@/types/navigation";

interface DashboardShellProps {
  children: React.ReactNode;
  config?: NavigationConfig;
  /** The signed-in user, welcomed in the top bar */
  user?: ShellUser;
  /** True on the first page after signing in */
  showWelcome?: boolean;
  /** A notice above every page (e.g. the subscription ending), built on the server */
  notice?: React.ReactNode;
}

export function DashboardShell({ children, config = navigationConfig, user, showWelcome = false, notice }: DashboardShellProps) {
  return (
    <div className="relative isolate min-h-screen flex flex-col lg:flex-row">
      {/* The colour field behind the glass surfaces (.app-ambient in globals.css) */}
      <div aria-hidden="true" className="app-ambient" />
      {showWelcome && user && <WelcomeOverlay firstName={user.firstName} />}

      {/* Mobile Topbar & Sliding Drawer */}
      <MobileSidebar config={config} />

      {/* Desktop Persistent Sidebar (data-app-sidebar: hidden by the dental chart's Expand view) */}
      <div data-app-sidebar className="hidden lg:block shrink-0">
        <Sidebar config={config} className="w-64 h-screen sticky top-0 bg-white/45 dark:bg-slate-900/45 border-r border-white/70 dark:border-slate-700/30 shadow-[inset_-1px_0_0_rgba(15,23,42,0.05),6px_0_24px_-12px_rgba(15,23,42,0.12)] dark:shadow-[6px_0_24px_-12px_rgba(0,0,0,0.5)]" />
      </div>

      {/* Main Content Area: transparent over the ambient canvas (never plain white) */}
      <main className="flex-1 min-w-0 px-4 pb-4 sm:px-6 sm:pb-6 lg:px-8 lg:pb-8">
        {/* Pages are at most 7xl wide; a page that needs the room (the dental chart)
            marks itself data-page-width="full" */}
        <div className="max-w-7xl mx-auto w-full [&:has([data-page-width=full])]:max-w-none">
          <TopBar user={user} />
          {notice}
          {children}
        </div>
      </main>
    </div>
  );
}