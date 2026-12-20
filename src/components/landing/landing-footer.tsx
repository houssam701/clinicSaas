import Link from "next/link";
import { Logo } from "@/components/shared/Logo";
import { LANDING_NAV } from "@/config/landing";
import { EXTERNAL_URLS, PATHS } from "@/config/path";
import { SUPPORT_EMAIL } from "@/config/support";

const linkClass = "text-[15px] text-blue-100/75 transition-colors hover:text-white";

export function LandingFooter() {
  return (
    <footer className="bg-(--l-night) text-blue-100/75">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo size="md" tone="inverse" animated={false} />
          <p className="mt-5 max-w-xs text-[15px] leading-relaxed">
            Patients, appointments and finances for your clinic, in one place.
          </p>
        </div>

        <nav aria-label="Product">
          <h2 className="text-sm font-semibold text-white">Product</h2>
          <ul className="mt-4 space-y-3">
            {LANDING_NAV.map((item) => (
              <li key={item.section}>
                <Link href={PATHS.homeSection(item.section)} className={linkClass}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Account">
          <h2 className="text-sm font-semibold text-white">Account</h2>
          <ul className="mt-4 space-y-3">
            <li>
              <Link href={PATHS.login} className={linkClass}>
                Sign in
              </Link>
            </li>
            <li>
              <Link href={PATHS.forgotPassword} className={linkClass}>
                Forgot password
              </Link>
            </li>
          </ul>
        </nav>

        <div>
          <h2 className="text-sm font-semibold text-white">Contact</h2>
          <ul className="mt-4 space-y-3">
            <li>
              <a href={EXTERNAL_URLS.email(SUPPORT_EMAIL)} className={linkClass}>
                {SUPPORT_EMAIL}
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-5 py-6 text-sm">© {new Date().getFullYear()} BienSync. All rights reserved.</p>
      </div>
    </footer>
  );
}
