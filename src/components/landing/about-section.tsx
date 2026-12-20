import { HiOutlineClipboardDocumentList, HiOutlineEnvelope, HiOutlineKey } from "react-icons/hi2";
import { LANDING_ABOUT, LANDING_SECTION } from "@/config/landing";
import { PATHS } from "@/config/path";
import { PillLink, SectionHeading } from "./landing-ui";

/** Activity log rows for the picture (made up). */
const SAMPLE_ACTIVITY = [
  { who: "Nour (front desk)", what: "booked Lina Farah for Tue 11:15", when: "09:02" },
  { who: "Dr. Rami", what: "recorded a payment of $130", when: "10:47" },
  { who: "Dr. Rami", what: "gave Nour access to Finances (view)", when: "11:20" },
];

/** Why BienSync: the text on the left, a pair of product cards on the right. */
export function AboutSection() {
  return (
    <section aria-labelledby="landing-about" className="bg-white py-24 sm:py-32">
      <div className="mx-auto grid max-w-7xl items-center gap-16 px-5 lg:grid-cols-2">
        <div>
          <SectionHeading id="landing-about" eyebrow={LANDING_ABOUT.eyebrow} heading={LANDING_ABOUT.heading} align="left" />
          <p data-reveal className="mt-6 max-w-xl text-[17px] leading-relaxed">
            {LANDING_ABOUT.text}
          </p>
          <ul className="mt-10 space-y-7">
            {LANDING_ABOUT.points.map((point) => {
              const Icon = point.icon;
              return (
                <li key={point.title} data-reveal className="flex gap-4">
                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-(--l-blue) text-white">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold">{point.title}</h3>
                    <p className="mt-1 max-w-md text-[15px] leading-relaxed">{point.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <div data-reveal className="mt-10">
            <PillLink href={PATHS.homeSection(LANDING_SECTION.modules)}>See every module</PillLink>
          </div>
        </div>

        {/* Two overlapping cards: the activity log, and a reminder email */}
        <div aria-hidden="true" className="relative mx-auto w-full max-w-lg pb-24 sm:pb-16">
          <div data-reveal className="rounded-[1.75rem] bg-(--l-smoke) p-6 sm:p-8">
            <p className="flex items-center gap-2 text-sm font-semibold text-(--l-ink)">
              <HiOutlineClipboardDocumentList className="h-5 w-5 text-(--l-blue)" />
              Activity log
            </p>
            <ul className="mt-5 space-y-3">
              {SAMPLE_ACTIVITY.map((row) => (
                <li key={row.when} className="flex gap-3 rounded-2xl bg-white p-3.5 shadow-[0_8px_20px_-16px_rgba(15,23,42,0.4)]">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-(--l-blue)" />
                  <span className="min-w-0 flex-1 text-[13px] leading-snug">
                    <span className="font-semibold text-(--l-ink)">{row.who}</span> {row.what}
                  </span>
                  <span className="text-[11px] text-slate-400">{row.when}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex items-center gap-2 text-[12px] text-slate-500">
              <HiOutlineKey className="h-4 w-4" />
              Read-only: nobody can edit or delete a line.
            </p>
          </div>

          <div
            data-parallax
            className="absolute -bottom-2 right-0 w-[78%] rounded-3xl bg-(--l-navy) p-5 text-white shadow-[0_30px_60px_-25px_rgba(10,18,48,0.7)] sm:-right-6 sm:bottom-0 sm:w-[66%]"
          >
            <p className="flex items-center gap-2 text-[13px] font-semibold">
              <HiOutlineEnvelope className="h-4.5 w-4.5 text-blue-300" />
              Appointment reminder
            </p>
            <p className="mt-3 text-[13px] leading-relaxed text-blue-100/80">
              Hello Lina, this is a reminder of your appointment tomorrow at 11:15.
            </p>
            <span className="mt-4 inline-flex rounded-full bg-(--l-blue) px-4 py-2 text-[12px] font-semibold">Sent automatically</span>
          </div>
        </div>
      </div>
    </section>
  );
}
