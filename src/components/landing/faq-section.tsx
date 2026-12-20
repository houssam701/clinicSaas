import { HiOutlineEnvelope, HiPlus } from "react-icons/hi2";
import { DEMO_EMAIL_SUBJECT, LANDING_FAQ, LANDING_FAQ_INTRO, LANDING_SECTION } from "@/config/landing";
import { EXTERNAL_URLS } from "@/config/path";
import { SUPPORT_EMAIL } from "@/config/support";
import { PillLink, SectionHeading } from "./landing-ui";

/** Questions as native <details> (no JavaScript), with a way to ask your own. */
export function FaqSection() {
  return (
    <section id={LANDING_SECTION.faq} aria-labelledby="landing-faq" className="bg-white py-24 sm:py-32">
      <div className="mx-auto grid max-w-7xl gap-14 px-5 lg:grid-cols-[0.85fr_1.15fr]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHeading id="landing-faq" eyebrow={LANDING_FAQ_INTRO.eyebrow} heading={LANDING_FAQ_INTRO.heading} align="left" />
          <div data-reveal className="mt-10 rounded-[1.75rem] bg-(--l-navy) p-7 text-blue-100/85">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-(--l-blue) text-white">
              <HiOutlineEnvelope aria-hidden="true" className="h-6 w-6" />
            </span>
            <h3 className="mt-5 text-xl font-semibold text-white">Another question?</h3>
            <p className="mt-2 text-[15px] leading-relaxed">Write to us and a person from the BienSync team will answer.</p>
            <PillLink href={EXTERNAL_URLS.email(SUPPORT_EMAIL, DEMO_EMAIL_SUBJECT)} tone="white" className="mt-6">
              {SUPPORT_EMAIL}
            </PillLink>
          </div>
        </div>

        <div className="space-y-3">
          {LANDING_FAQ.map((item, i) => (
            <details key={item.question} data-reveal open={i === 0} className="landing-faq group rounded-3xl bg-(--l-smoke) open:bg-white open:shadow-[0_24px_50px_-30px_rgba(10,18,48,0.4)] open:ring-1 open:ring-(--l-line)">
              <summary className="flex min-h-11 items-center justify-between gap-4 rounded-3xl px-6 py-5 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300/60">
                <span className="font-heading text-lg font-semibold text-(--l-ink)">{item.question}</span>
                <span className="landing-faq-icon inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-(--l-blue)">
                  <HiPlus aria-hidden="true" className="h-4 w-4" />
                </span>
              </summary>
              <p className="px-6 pb-6 text-[15px] leading-relaxed">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
