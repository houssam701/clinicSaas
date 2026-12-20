import { HiSparkles } from "react-icons/hi2";
import { LANDING_MARQUEE } from "@/config/landing";

/**
 * A band of what BienSync covers, sliding sideways. The words are written
 * twice so the loop is seamless; screen readers get the list once.
 */
export function MarqueeBand() {
  const copy = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {LANDING_MARQUEE.map((word) => (
        <li key={word} className="font-heading flex items-center gap-8 pr-8 text-3xl font-semibold text-white sm:text-5xl">
          {word}
          <HiSparkles aria-hidden="true" className="h-6 w-6 text-blue-300 sm:h-8 sm:w-8" />
        </li>
      ))}
    </ul>
  );

  return (
    <section aria-label="Everything in BienSync" className="overflow-hidden bg-(--l-navy) py-8 sm:py-10">
      <div data-marquee-track className="landing-marquee-track flex">
        {copy(false)}
        {copy(true)}
      </div>
    </section>
  );
}
