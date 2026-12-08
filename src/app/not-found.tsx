import type { Metadata } from "next";
import { NotFoundScreen } from "@/components/shared/not-found-screen";
import { PATHS } from "@/config/path";

export const metadata: Metadata = { title: "Page not found | BienSync" };

/** Any URL that matches no page. Home sends the user to their role's start page (or sign in). */
export default function NotFound() {
  return <NotFoundScreen homeHref={PATHS.home} />;
}
