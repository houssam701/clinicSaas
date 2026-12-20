import Link from "next/link";
import { HiBars3 } from "react-icons/hi2";
import { Logo } from "@/components/shared/Logo";
import { LANDING_NAV } from "@/config/landing";
import { PATHS } from "@/config/path";
import { PillLink } from "./landing-ui";

/**
 * The fixed bar: clear over the hero, a dark frosted pill once the page
 * scrolls (LandingMotion toggles .is-scrolled). On phones the links fold into
 * a <details> menu, so the bar needs no client JavaScript of its own.
 */
export function LandingNav() {
  return (
    <header data-landing-nav className="landing-nav fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5">
      <div className="landing-nav-inner mx-auto flex max-w-7xl items-center justify-between gap-4 rounded-full py-2 pr-2 pl-5">
        <Logo size="sm" tone="inverse" href={PATHS.home} animated={false} />

        <nav aria-label="Sections" className="hidden lg:block">
          <ul className="flex items-center gap-1 rounded-full bg-white/10 p-1">
            {LANDING_NAV.map((item) => (
              <li key={item.section}>
                <Link
                  href={PATHS.homeSection(item.section)}
                  className="inline-flex rounded-full px-4 py-2 text-sm font-medium text-white/85 transition-colors duration-150 hover:bg-white hover:text-(--l-blue) focus-visible:bg-white focus-visible:text-(--l-blue) focus-visible:outline-none"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <PillLink href={PATHS.login} tone="white" className="hidden sm:inline-flex">
            Sign in
          </PillLink>

          <details className="landing-menu relative lg:hidden">
            <summary
              aria-label="Open the menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
            >
              <HiBars3 aria-hidden="true" className="h-5 w-5" />
            </summary>
            <div className="absolute right-0 mt-3 w-64 rounded-3xl bg-white p-2 shadow-[0_24px_60px_-20px_rgba(10,18,48,0.5)]">
              <ul>
                {LANDING_NAV.map((item) => (
                  <li key={item.section}>
                    <Link
                      href={PATHS.homeSection(item.section)}
                      className="flex min-h-11 items-center rounded-2xl px-4 text-[15px] font-medium text-(--l-ink) hover:bg-(--l-smoke) hover:text-(--l-blue)"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href={PATHS.login}
                className="mt-1 flex min-h-11 items-center justify-center rounded-2xl bg-(--l-blue) px-4 text-[15px] font-semibold text-white sm:hidden"
              >
                Sign in
              </Link>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
