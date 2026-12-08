import { NotFoundScreen } from "@/components/shared/not-found-screen";
import { PATHS } from "@/config/path";

/** notFound() from a platform page (e.g. a deleted record): shown inside the shell. */
export default function NotFound() {
  return <NotFoundScreen variant="inset" homeHref={PATHS.platform.dashboard} homeLabel="Back to dashboard" />;
}
