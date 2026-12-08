import { NotFoundScreen } from "@/components/shared/not-found-screen";
import { PATHS } from "@/config/path";

/** notFound() from a clinic workspace page (e.g. a deleted record): shown inside the shell. */
export default function NotFound() {
  return <NotFoundScreen variant="inset" homeHref={PATHS.dashboard} homeLabel="Back to dashboard" />;
}
