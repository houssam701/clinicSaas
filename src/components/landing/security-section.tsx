import { LANDING_SECTION, LANDING_SECURITY, LANDING_STATS } from "@/config/landing";
import { SectionHeading } from "./landing-ui";

/** A rounded blue panel: how data is protected, then a row of counted figures. */
export function SecuritySection() {
  return (
    <section id={LANDING_SECTION.security} aria-labelledby="landing-security" className="px-3 sm:px-5">
      <div className="landing-hero relative isolate overflow-hidden rounded-[2rem] py-20 sm:rounded-[2.5rem] sm:py-28">
        <div aria-hidden="true" className="landing-grid absolute inset-0 -z-10" />
        <div className="mx-auto max-w-7xl px-5">
          <SectionHeading id="landing-security" eyebrow={LANDING_SECURITY.eyebrow} heading={LANDING_SECURITY.heading} tone="light" />

          <ul className="mt-14 grid gap-5 md:grid-cols-3">
            {LANDING_SECURITY.items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} data-reveal className="rounded-3xl border border-white/15 bg-white/10 p-7 text-blue-50">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-(--l-blue)">
                    <Icon aria-hidden="true" className="h-6 w-6" />
                  </span>
                  <h3 className="mt-6 text-xl font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed">{item.text}</p>
                </li>
              );
            })}
          </ul>

          <dl className="mt-14 grid gap-8 border-t border-white/15 pt-12 sm:grid-cols-3">
            {LANDING_STATS.map((stat) => (
              <div key={stat.label} data-reveal className="flex flex-col-reverse gap-2 text-center">
                <dt className="mx-auto max-w-56 text-[15px] text-blue-100/85">{stat.label}</dt>
                <dd className="font-heading text-6xl font-bold text-white">
                  <span data-count={stat.value}>{stat.value}</span>
                  {stat.suffix && <span className="text-3xl text-blue-200">{stat.suffix}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
