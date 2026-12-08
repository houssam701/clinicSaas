import Link from "next/link";
import { HiOutlineHome, HiOutlineQuestionMarkCircle } from "react-icons/hi2";
import { STATUS_PRIMARY_ACTION, StatusScreen } from "@/components/shared/status-screen";

export interface NotFoundScreenProps {
  /** Where the button leads, from PATHS */
  homeHref: string;
  homeLabel?: string;
  variant?: "page" | "inset";
}

/** What every not-found.tsx shows: the page (or record) doesn't exist, and a way home. */
export function NotFoundScreen({ homeHref, homeLabel = "Go to home", variant = "page" }: NotFoundScreenProps) {
  return (
    <StatusScreen
      variant={variant}
      code="404"
      icon={<HiOutlineQuestionMarkCircle aria-hidden="true" className="h-6 w-6" />}
      title="Page not found"
      message="The page you're looking for doesn't exist, was moved, or the record was deleted."
      actions={
        <Link href={homeHref} className={STATUS_PRIMARY_ACTION}>
          <HiOutlineHome aria-hidden="true" className="h-4 w-4" />
          {homeLabel}
        </Link>
      }
    />
  );
}
