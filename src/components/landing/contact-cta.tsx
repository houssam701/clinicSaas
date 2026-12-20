import { DEMO_EMAIL_SUBJECT, LANDING_CTA, LANDING_SECTION } from "@/config/landing";
import { EXTERNAL_URLS, PATHS } from "@/config/path";
import { SUPPORT_EMAIL } from "@/config/support";
import { PillLink } from "./landing-ui";

/** The closing call to action, on a dark rounded panel. */
export function ContactCta() {
  return (
    <section id={LANDING_SECTION.contact} aria-labelledby="landing-contact" className="bg-white px-3 pb-3 sm:px-5 sm:pb-5">
      <div className="relative isolate overflow-hidden rounded-[2rem] bg-(--l-navy) px-6 py-20 text-center sm:rounded-[2.5rem] sm:py-28">
        <div
          aria-hidden="true"
          className="absolute -top-40 left-1/2 -z-10 h-96 w-[48rem] -translate-x-1/2 rounded-full bg-(--l-blue) opacity-40 blur-3xl"
        />
        <h2 id="landing-contact" data-split className="mx-auto max-w-3xl text-balance text-4xl font-bold leading-[1.05] tracking-[-0.02em] text-white sm:text-6xl">
          {LANDING_CTA.heading}
        </h2>
        <p data-reveal className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-blue-100/80">
          {LANDING_CTA.text}
        </p>
        <div data-reveal className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <PillLink href={EXTERNAL_URLS.email(SUPPORT_EMAIL, DEMO_EMAIL_SUBJECT)}>Book a free demo</PillLink>
          <PillLink href={PATHS.login} tone="white">
            Sign in
          </PillLink>
        </div>
      </div>
    </section>
  );
}
