import { HiCheck, HiOutlineHeart, HiOutlineSquares2X2 } from "react-icons/hi2";
import {
  LANDING_DENTAL,
  LANDING_EVERY_CLINIC,
  LANDING_SECTION,
  LANDING_SPECIALTIES_INTRO,
  LANDING_THERAPY,
} from "@/config/landing";
import { PATHS } from "@/config/path";
import { cn } from "@/lib/utils";
import { PillLink, SectionHeading } from "./landing-ui";
import { ModuleMock, TherapyMock } from "./product-mocks";

function Label({ children, tone }: { children: React.ReactNode; tone: "dark" | "light" }) {
  return (
    <p
      className={cn(
        "inline-flex items-center gap-2 self-start rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.12em]",
        tone === "dark" ? "bg-white/10 text-blue-100" : "bg-white text-(--l-blue)",
      )}
    >
      {children}
    </p>
  );
}

function CheckList({ items, tone }: { items: string[]; tone: "blue" | "white" }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className={cn("flex items-start gap-3 text-[15px]", tone === "white" ? "text-white" : "text-(--l-ink)")}>
          <span
            className={cn(
              "mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
              tone === "white" ? "bg-white/15" : "bg-(--l-blue) text-white",
            )}
          >
            <HiCheck aria-hidden="true" className="h-3.5 w-3.5" />
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

/**
 * What each kind of clinic gets: therapy first (a wide dark card with its own
 * picture), then dental and what every clinic shares.
 */
export function SpecialtiesSection() {
  return (
    <section id={LANDING_SECTION.specialties} aria-labelledby="landing-specialties" className="bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5">
        <SectionHeading id="landing-specialties" eyebrow={LANDING_SPECIALTIES_INTRO.eyebrow} heading={LANDING_SPECIALTIES_INTRO.heading} />
        <p data-reveal className="mx-auto mt-6 max-w-2xl text-center text-[17px] leading-relaxed">
          {LANDING_SPECIALTIES_INTRO.text}
        </p>

        {/* Therapy & physiotherapy */}
        <article
          data-reveal
          aria-labelledby="landing-therapy"
          className="relative isolate mt-14 grid gap-12 overflow-hidden rounded-[2rem] bg-(--l-navy) p-7 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:p-14"
        >
          <div aria-hidden="true" className="absolute -top-32 -right-24 -z-10 h-80 w-80 rounded-full bg-(--l-blue) opacity-40 blur-3xl" />
          <div>
            <Label tone="dark">
              <HiOutlineHeart aria-hidden="true" className="h-4 w-4" />
              {LANDING_THERAPY.label}
            </Label>
            <h3 id="landing-therapy" className="mt-5 max-w-lg text-3xl font-bold leading-tight text-white sm:text-4xl">
              {LANDING_THERAPY.heading}
            </h3>
            <p className="mt-4 max-w-lg text-[16px] leading-relaxed text-blue-100/80">{LANDING_THERAPY.text}</p>
            <ul className="mt-10 grid gap-x-8 gap-y-7 sm:grid-cols-2">
              {LANDING_THERAPY.points.map((point) => {
                const Icon = point.icon;
                return (
                  <li key={point.title} className="flex gap-4">
                    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-(--l-blue) text-white">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </span>
                    <div>
                      <h4 className="font-heading text-[17px] font-semibold text-white">{point.title}</h4>
                      <p className="mt-1 text-[14px] leading-relaxed text-blue-100/75">{point.text}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          <div data-parallax className="mx-auto w-full max-w-md">
            <TherapyMock />
          </div>
        </article>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {/* Dental */}
          <article data-reveal aria-labelledby="landing-dental" className="flex flex-col gap-5 rounded-[2rem] bg-(--l-smoke) p-7 sm:p-10">
            <Label tone="light">
              <HiOutlineSquares2X2 aria-hidden="true" className="h-4 w-4" />
              {LANDING_DENTAL.label}
            </Label>
            <h3 id="landing-dental" className="text-2xl font-bold sm:text-3xl">
              {LANDING_DENTAL.heading}
            </h3>
            <CheckList items={LANDING_DENTAL.points} tone="blue" />
            <div className="mt-auto pt-2">
              <ModuleMock kind="dental" />
            </div>
          </article>

          {/* What every clinic shares */}
          <article data-reveal aria-labelledby="landing-every-clinic" className="flex flex-col gap-5 rounded-[2rem] bg-(--l-blue) p-7 sm:p-10">
            <Label tone="dark">{LANDING_EVERY_CLINIC.label}</Label>
            <h3 id="landing-every-clinic" className="text-2xl font-bold text-white sm:text-3xl">
              {LANDING_EVERY_CLINIC.heading}
            </h3>
            <CheckList items={LANDING_EVERY_CLINIC.points} tone="white" />
            <PillLink href={PATHS.homeSection(LANDING_SECTION.modules)} tone="white" className="mt-auto self-start pt-2">
              See every module
            </PillLink>
          </article>
        </div>
      </div>
    </section>
  );
}
