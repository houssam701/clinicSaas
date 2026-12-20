import { HiOutlineBanknotes, HiOutlineCalendarDays, HiOutlineChartBar, HiOutlineCheckCircle, HiOutlineEnvelope, HiOutlineUsers } from "react-icons/hi2";
import { DEMO_EMAIL_SUBJECT, LANDING_HERO } from "@/config/landing";
import { EXTERNAL_URLS } from "@/config/path";
import { SUPPORT_EMAIL } from "@/config/support";
import { DashboardMock } from "./product-mocks";
import { PillLink } from "./landing-ui";

const MODULE_ICONS = [HiOutlineUsers, HiOutlineCalendarDays, HiOutlineBanknotes, HiOutlineChartBar];

/**
 * A giant wordmark on the blue field; the dashboard rises out of it into the
 * dark band below, with what BienSync covers on the left and the call to
 * action on the right. Parts marked data-hero-hide wait for the GSAP intro.
 */
export function LandingHero() {
  return (
    <section data-hero aria-labelledby="landing-title" className="landing-hero relative isolate overflow-hidden">
      <div aria-hidden="true" className="landing-grid absolute inset-0 -z-10" />

      <div className="mx-auto flex max-w-7xl flex-col items-center px-5 pt-32 text-center sm:pt-36">
        <p
          data-hero-hide
          data-hero-kicker
          className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-sm font-medium text-white"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
          {LANDING_HERO.kicker}
        </p>
        <h1
          id="landing-title"
          data-hero-hide
          data-hero-word
          className="landing-hero-word mt-6 font-bold text-white"
        >
          Bien<span className="text-blue-200">Sync</span>
        </h1>
      </div>

      <div className="relative mt-10 sm:mt-14">
        {/* The dark band the dashboard stands in */}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-[62%] bg-(--l-navy) lg:h-[52%]" />

        <div className="mx-auto grid max-w-7xl items-end gap-10 px-5 pb-14 lg:grid-cols-[1fr_minmax(0,680px)_1fr] lg:gap-8 lg:pb-16">
          <div data-hero-hide data-hero-side className="order-2 text-white lg:order-1 lg:pb-2">
            <ul aria-hidden="true" className="flex -space-x-2">
              {MODULE_ICONS.map((Icon, i) => (
                <li key={i} className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-(--l-navy) bg-white text-(--l-blue)">
                  <Icon className="h-4.5 w-4.5" />
                </li>
              ))}
            </ul>
            <p className="font-heading mt-4 text-5xl font-bold text-white">{LANDING_HERO.modulesCount}</p>
            <p className="mt-2 max-w-60 text-[15px] leading-relaxed text-blue-100/80">{LANDING_HERO.modulesLine}</p>
          </div>

          <div className="relative order-1 lg:order-2">
            <div data-hero-hide data-hero-mock>
              <DashboardMock />
            </div>
            <div
              data-hero-hide
              data-hero-chip
              data-float
              aria-hidden="true"
              className="absolute -top-5 -left-3 hidden items-center gap-2 rounded-2xl bg-white px-3.5 py-2.5 text-left shadow-[0_18px_40px_-18px_rgba(10,18,48,0.6)] sm:flex lg:-left-10"
            >
              <HiOutlineEnvelope className="h-5 w-5 text-(--l-blue)" />
              <span className="text-[12px] leading-tight">
                <span className="block font-semibold text-(--l-ink)">Reminder sent</span>
                <span className="text-slate-500">for tomorrow, 11:15</span>
              </span>
            </div>
            <div
              data-hero-hide
              data-hero-chip
              data-float
              aria-hidden="true"
              className="absolute -right-3 bottom-10 hidden items-center gap-2 rounded-2xl bg-white px-3.5 py-2.5 text-left shadow-[0_18px_40px_-18px_rgba(10,18,48,0.6)] sm:flex lg:-right-10"
            >
              <HiOutlineCheckCircle className="h-5 w-5 text-emerald-500" />
              <span className="text-[12px] leading-tight">
                <span className="block font-semibold text-(--l-ink)">Paid in full</span>
                <span className="text-slate-500">receipt ready to send</span>
              </span>
            </div>
          </div>

          <div data-hero-hide data-hero-side className="order-3 flex flex-col items-start gap-6 lg:items-end lg:pb-2 lg:text-right">
            <p className="max-w-xs text-lg leading-relaxed text-white">{LANDING_HERO.tagline}</p>
            <PillLink href={EXTERNAL_URLS.email(SUPPORT_EMAIL, DEMO_EMAIL_SUBJECT)} tone="white">
              Book a free demo
            </PillLink>
          </div>
        </div>
      </div>
    </section>
  );
}
