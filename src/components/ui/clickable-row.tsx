"use client";

import type { MouseEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * A table row that opens `href` when clicked anywhere on it. Keep a real
 * <Link> to the same page in one cell: keyboard and screen-reader users reach
 * the page through it, so the row itself needs no role or tab stop.
 * Ctrl/Cmd-click and middle-click open a new tab, like a link; clicks on a
 * link or button inside the row, or that end a text selection, are left alone.
 */
export function ClickableRow({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const router = useRouter();

  function open(event: MouseEvent<HTMLTableRowElement>) {
    if ((event.target as HTMLElement).closest("a, button, input, select, textarea, label")) return;
    if (window.getSelection()?.toString()) return;
    if (event.ctrlKey || event.metaKey || event.button === 1) {
      window.open(href, "_blank", "noopener");
      return;
    }
    router.push(href);
  }

  return (
    <tr
      onClick={(e) => e.button === 0 && open(e)}
      onAuxClick={(e) => e.button === 1 && open(e)}
      className={cn("cursor-pointer", className)}
    >
      {children}
    </tr>
  );
}
