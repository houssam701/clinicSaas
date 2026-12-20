import Link from "next/link";
import { HiArrowRight } from "react-icons/hi2";
import { LANDING_SECTION, LANDING_STRIP } from "@/config/landing";
import { PATHS } from "@/config/path";
import { cn } from "@/lib/utils";

/** Three cells right under the hero; the middle one is filled blue. */
export function FeatureStrip() {
  return (
    <section id={LANDING_SECTION.features} aria-label="What BienSync does" className="bg-(--l-smoke)">
      <ul className="mx-auto grid max-w-7xl md:grid-cols-3">
        {LANDING_STRIP.map((feature, i) => {
          const featured = i === 1;
          const Icon = feature.icon;
          return (
            <li
              key={feature.title}
              data-reveal
              className={cn("flex flex-col gap-4 px-6 py-10 sm:px-10 sm:py-12", featured ? "bg-(--l-blue) text-blue-50" : "text-(--l-text)")}
            >
              <span
                className={cn(
                  "inline-flex h-12 w-12 items-center justify-center rounded-2xl",
                  featured ? "bg-white/15 text-white" : "bg-white text-(--l-blue)",
                )}
              >
                <Icon aria-hidden="true" className="h-6 w-6" />
              </span>
              <h3 className={cn("text-xl font-semibold", featured && "text-white")}>{feature.title}</h3>
              <p className="max-w-sm text-[15px] leading-relaxed">{feature.text}</p>
              <Link
                href={PATHS.homeSection(LANDING_SECTION.modules)}
                className={cn(
                  "group mt-auto inline-flex items-center gap-3 self-start rounded-full text-sm font-semibold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300/60",
                  featured ? "text-white" : "text-(--l-ink)",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full transition-transform duration-200 group-hover:translate-x-1",
                    featured ? "bg-white text-(--l-blue)" : "bg-(--l-blue) text-white",
                  )}
                >
                  <HiArrowRight className="h-4 w-4" />
                </span>
                See how it works
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
