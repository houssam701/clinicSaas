"use client";

import React, { useState, useEffect, useRef } from "react";
import { SidebarBrand } from "./sidebar-brand";
import { Sidebar } from "./sidebar";
import { navigationConfig } from "@/config/navigation";
import type { NavigationConfig } from "@/types/navigation";
import { HiBars3, HiXMark } from "react-icons/hi2";
import { cn } from "@/lib/utils";

interface MobileSidebarProps {
  config?: NavigationConfig;
}

/** A swipe that ends further left than this share of the drawer's width closes it */
const SWIPE_CLOSE_RATIO = 0.3;
/** Finger movement (px) before a touch counts as a swipe rather than a tap or a scroll */
const SWIPE_START_PX = 10;

/**
 * Phones and tablets: a sticky bar with the menu button, and the navigation
 * in a drawer that slides in from the left.
 *
 * Motion (GPU only: `translate` and `opacity`, never layout):
 *   - Opens on a soft spring-like curve, closes a little faster.
 *   - The links fade in one after another (CSS in globals.css, `[data-mobile-drawer]`).
 *   - Swipe left to close: the drawer follows the finger through refs and inline
 *     styles, so dragging never re-renders React.
 * Reduced motion: no slide, no stagger (globals.css).
 */
export function MobileSidebar({ config = navigationConfig }: MobileSidebarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const swipe = useRef<{ x: number; y: number; dx: number; dragging: boolean } | null>(null);

  // Escape closes; the page behind doesn't scroll while the drawer is open
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Focus moves into the drawer when it opens, and back to the menu button when it closes
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen) closeButtonRef.current?.focus({ preventScroll: true });
    else if (wasOpen.current) openButtonRef.current?.focus({ preventScroll: true });
    wasOpen.current = isOpen;
  }, [isOpen]);

  // ── Swipe left to close ──────────────────────────────────────────────────────
  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    swipe.current = { x: t.clientX, y: t.clientY, dx: 0, dragging: false };
  }

  function onTouchMove(e: React.TouchEvent) {
    const s = swipe.current;
    const drawer = drawerRef.current;
    if (!s || !drawer) return;
    const t = e.touches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (!s.dragging) {
      if (Math.abs(dx) < SWIPE_START_PX && Math.abs(dy) < SWIPE_START_PX) return;
      // Scrolling the links, or a swipe to the right: not ours
      if (Math.abs(dy) > Math.abs(dx) || dx > 0) {
        swipe.current = null;
        return;
      }
      s.dragging = true;
      drawer.style.transition = "none";
      if (backdropRef.current) backdropRef.current.style.transition = "none";
    }
    s.dx = Math.min(0, dx);
    drawer.style.translate = `${s.dx}px 0`;
    if (backdropRef.current) backdropRef.current.style.opacity = String(Math.max(0, 1 + s.dx / drawer.offsetWidth));
  }

  function onTouchEnd() {
    const s = swipe.current;
    swipe.current = null;
    const drawer = drawerRef.current;
    if (!s?.dragging || !drawer) return;
    // Hand back to the CSS classes: the drawer animates from where the finger let go
    drawer.style.transition = "";
    drawer.style.translate = "";
    if (backdropRef.current) {
      backdropRef.current.style.transition = "";
      backdropRef.current.style.opacity = "";
    }
    if (s.dx < -drawer.offsetWidth * SWIPE_CLOSE_RATIO) setIsOpen(false);
  }

  return (
    <>
      {/* Sticky Mobile Topbar */}
      <div className="lg:hidden sticky top-0 z-30 w-full glass-bar border-b px-4 py-3 flex items-center justify-between transition-colors">
        <SidebarBrand brand={config.brand} />

        <button
          ref={openButtonRef}
          type="button"
          onClick={() => setIsOpen(true)}
          className="p-2 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 active:scale-95 transition-[background-color,scale] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          aria-label="Open navigation sidebar"
          aria-expanded={isOpen}
        >
          <HiBars3 aria-hidden="true" className="w-6 h-6" />
        </button>
      </div>

      {/* Dimmed layer outside the drawer (tapping it closes). No blur: a full-screen
          blur while fading in makes the slide stutter on phones */}
      <div
        ref={backdropRef}
        className={cn(
          "fixed inset-0 z-40 bg-slate-900/30 dark:bg-black/50 transition-opacity lg:hidden cursor-pointer",
          isOpen ? "opacity-100 duration-300 ease-out" : "opacity-0 pointer-events-none duration-200 ease-in"
        )}
        onClick={() => setIsOpen(false)}
        aria-hidden="true"
      />

      {/* Sliding drawer. Tailwind v4's translate-x-* sets the CSS `translate`
          property, so that (not `transform`) is what transitions */}
      <div
        ref={drawerRef}
        data-mobile-drawer
        data-open={isOpen || undefined}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] glass-menu rounded-r-2xl border-l-0 lg:hidden flex flex-col",
          "will-change-[translate] [contain:layout_paint] transition-[translate,visibility] motion-reduce:transition-none",
          isOpen
            ? "translate-x-0 duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
            : "-translate-x-full invisible duration-[260ms] ease-[cubic-bezier(0.4,0,1,1)]"
        )}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile Navigation"
      >
        {/* Drawer Header with Close Button */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-900/[0.06] dark:border-white/[0.06] px-6 pt-5 pb-4">
          <SidebarBrand brand={config.brand} />
          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => setIsOpen(false)}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-[color,background-color,rotate] duration-200 hover:rotate-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            aria-label="Close navigation sidebar"
          >
            <HiXMark aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>

        {/* Sidebar Nav & Content: fills the drawer, and scrolls only if the links do not fit */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
          <Sidebar
            className="w-full min-h-full pt-3 px-6"
            showBrand={false}
            config={config}
            onNavigate={() => setIsOpen(false)}
          />
        </div>
      </div>
    </>
  );
}
