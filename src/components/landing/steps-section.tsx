import { LANDING_SECTION, LANDING_STEPS, LANDING_STEPS_INTRO } from "@/config/landing";
import { SectionHeading } from "./landing-ui";

/** Four steps on a line that draws itself as you scroll. */
export function StepsSection() {
  return (
    <section id={LANDING_SECTION.start} aria-labelledby="landing-steps" className="bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5">
        <SectionHeading id="landing-steps" eyebrow={LANDING_STEPS_INTRO.eyebrow} heading={LANDING_STEPS_INTRO.heading} />

        <div data-steps className="relative mt-16">
        {/* The line behind the numbers (large screens) */}
        <div aria-hidden="true" className="absolute top-8 right-[12.5%] left-[12.5%] hidden h-0.5 bg-(--l-line) lg:block">
          <span data-step-line className="block h-full origin-left bg-(--l-blue)" />
        </div>
        <ol className="relative grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {LANDING_STEPS.map((step, i) => (
            <li key={step.title} data-reveal className="relative flex flex-col items-center text-center">
              <span className="font-heading relative inline-flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-(--l-blue) text-xl font-bold text-white shadow-[0_12px_28px_-12px_rgba(38,98,240,0.8)]">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-6 text-xl font-semibold">{step.title}</h3>
              <p className="mt-2 max-w-64 text-[15px] leading-relaxed">{step.text}</p>
            </li>
          ))}
        </ol>
        </div>
      </div>
    </section>
  );
}
