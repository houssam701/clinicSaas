import { HiCheck } from "react-icons/hi2";
import { LANDING_MODULES, LANDING_MODULES_INTRO, LANDING_SECTION } from "@/config/landing";
import { SectionHeading } from "./landing-ui";
import { ModuleMock } from "./product-mocks";

/**
 * The modules as cards that stack while you scroll (CSS sticky; GSAP shrinks
 * and shades the card underneath). On large screens a list on the left marks
 * the card in view.
 */
export function ModulesSection() {
  return (
    <section
      id={LANDING_SECTION.modules}
      aria-labelledby="landing-modules"
      className="relative bg-linear-to-b from-(--l-smoke) via-[#dfe8ff] to-(--l-smoke) py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-5">
        <SectionHeading id="landing-modules" eyebrow={LANDING_MODULES_INTRO.eyebrow} heading={LANDING_MODULES_INTRO.heading} />

        <div className="mt-16 grid gap-6 lg:grid-cols-[15rem_1fr] lg:gap-10">
          <ul aria-hidden="true" className="hidden lg:sticky lg:top-28 lg:block lg:self-start">
            {LANDING_MODULES.map((module) => {
              const Icon = module.icon;
              return (
                <li
                  key={module.number}
                  data-module-link
                  className="mb-3 flex items-center gap-3 rounded-2xl bg-white/60 px-4 py-3.5 text-[15px] font-semibold text-(--l-ink) transition-[background-color,color,box-shadow] duration-300"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-(--l-blue)">
                    <Icon className="h-4 w-4" />
                  </span>
                  {module.title}
                  <span className="landing-module-dot ml-auto h-2 w-2 rounded-full bg-(--l-blue) opacity-0 transition-opacity duration-300" />
                </li>
              );
            })}
          </ul>

          <ol className="space-y-8">
            {LANDING_MODULES.map((module, i) => {
              const Icon = module.icon;
              return (
                <li key={module.number} data-stack-card className="md:sticky" style={{ top: `${6 + i * 0.75}rem` }}>
                  <article
                    data-stack-inner
                    className="relative grid origin-top overflow-hidden rounded-[1.75rem] bg-white shadow-[0_30px_60px_-35px_rgba(10,18,48,0.45)] md:grid-cols-[1.05fr_1fr]"
                  >
                    <div className="flex flex-col gap-5 bg-(--l-blue) p-7 text-blue-50 sm:p-9">
                      <div className="flex items-start justify-between">
                        <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-white text-(--l-blue)">
                          <Icon aria-hidden="true" className="h-6 w-6" />
                        </span>
                        <span aria-hidden="true" className="font-heading text-4xl font-bold text-white/90">
                          {module.number}
                        </span>
                      </div>
                      <h3 className="text-3xl font-semibold text-white">{module.title}</h3>
                      <p className="max-w-sm text-[15px] leading-relaxed">{module.text}</p>
                      <ul className="mt-auto space-y-2.5">
                        {module.points.map((point) => (
                          <li key={point} className="flex items-center gap-3 text-[15px] text-white">
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15">
                              <HiCheck aria-hidden="true" className="h-3.5 w-3.5" />
                            </span>
                            {point}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex items-center justify-center bg-(--l-smoke) p-6 sm:p-9">
                      <ModuleMock kind={module.mock} />
                    </div>
                    {/* Darkens the card as the next one covers it */}
                    <div data-stack-shade aria-hidden="true" className="pointer-events-none absolute inset-0 bg-(--l-night) opacity-0" />
                  </article>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
