/**
 * Wraps each page (not the shell around it): a new copy mounts on every
 * navigation, so the page plays its short fade-in (.page-enter in globals.css).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
