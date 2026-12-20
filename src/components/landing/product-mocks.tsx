import {
  HiOutlineBanknotes,
  HiOutlineCalendarDays,
  HiOutlineChartBar,
  HiOutlineEnvelope,
  HiOutlineHome,
  HiOutlineMagnifyingGlass,
  HiOutlineUsers,
} from "react-icons/hi2";
import { FaWhatsapp } from "react-icons/fa6";
import type { LandingModule } from "@/config/landing";
import { cn } from "@/lib/utils";
import {
  SAMPLE_CURRENCY,
  SAMPLE_DAY,
  SAMPLE_MONTHS,
  SAMPLE_PATIENTS,
  SAMPLE_TEETH,
  SAMPLE_THERAPY_PLAN,
  SAMPLE_TILES,
  SAMPLE_TREATMENT,
  SAMPLE_WEEK,
} from "./sample-clinic";

/*
 * Pictures of the product, drawn in HTML (no screenshots to keep up to date).
 * They are decoration: each root is aria-hidden and the text beside it says
 * what it shows.
 */

const STATUS_DOT: Record<string, string> = {
  Completed: "bg-emerald-500",
  Scheduled: "bg-(--l-blue)",
};

function StatusDot({ status }: { status: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
      <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[status] ?? "bg-slate-400")} />
      {status}
    </span>
  );
}

function Initials({ children, className }: { children: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[11px] font-semibold text-(--l-blue)",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** The hero picture: a clinic's dashboard on an ordinary day. */
export function DashboardMock() {
  const nav = [HiOutlineHome, HiOutlineCalendarDays, HiOutlineUsers, HiOutlineBanknotes, HiOutlineChartBar];
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-[1.4rem] border border-white/40 bg-white shadow-[0_40px_80px_-30px_rgba(10,18,48,0.65)]"
    >
      <div className="flex items-center gap-1.5 border-b border-slate-100 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
        <span className="ml-3 h-5 flex-1 rounded-full bg-slate-100" />
      </div>
      <div className="flex">
        <div className="hidden flex-col items-center gap-3 border-r border-slate-100 bg-slate-50/70 px-3 py-4 sm:flex">
          {nav.map((Icon, i) => (
            <span
              key={i}
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-lg",
                i === 0 ? "bg-white text-(--l-blue) shadow-sm" : "text-slate-400",
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1 p-4 text-left sm:p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] text-slate-500">Tuesday</p>
              <p className="font-heading text-base font-semibold text-(--l-ink)">Good morning, Dr. Rami</p>
            </div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-(--l-blue)">Today</span>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
            {SAMPLE_TILES.map((tile) => (
              <div key={tile.label} className="rounded-xl border border-slate-100 bg-slate-50/60 p-2.5 sm:p-3">
                <p className="truncate text-[10px] text-slate-500 sm:text-[11px]">{tile.label}</p>
                <p className="font-heading mt-1 text-sm font-semibold text-(--l-ink) sm:text-lg">{tile.value}</p>
              </div>
            ))}
          </div>
          <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100">
            {SAMPLE_DAY.map((item) => (
              <li key={item.time} className="flex items-center gap-3 px-3 py-2.5">
                <span className="w-10 text-[11px] font-semibold text-slate-500">{item.time}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-semibold text-(--l-ink)">{item.name}</span>
                  <span className="block truncate text-[11px] text-slate-500">{item.reason}</span>
                </span>
                <StatusDot status={item.status} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function PatientsMock() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12px] text-slate-400">
        <HiOutlineMagnifyingGlass className="h-4 w-4" />
        Search patients
      </div>
      {SAMPLE_PATIENTS.map((patient) => (
        <div key={patient.name} className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-[0_8px_20px_-16px_rgba(15,23,42,0.4)]">
          <Initials>{patient.initials}</Initials>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold text-(--l-ink)">{patient.name}</span>
            <span className="block truncate text-[11px] text-slate-500">{patient.detail}</span>
          </span>
          {patient.owes && (
            <span className="rounded bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">Owes {patient.owes}</span>
          )}
        </div>
      ))}
    </div>
  );
}

function CalendarMock() {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  return (
    <div className="rounded-xl bg-white p-3 shadow-[0_8px_20px_-16px_rgba(15,23,42,0.4)]">
      <div className="grid grid-cols-5 gap-1.5 pb-2 text-center text-[11px] font-semibold text-slate-500">
        {days.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="grid grid-cols-5 grid-rows-[repeat(8,1.6rem)] gap-1.5">
        {SAMPLE_WEEK.map((block) => (
          <span
            key={`${block.day}-${block.start}`}
            className="overflow-hidden rounded-md border-l-2 border-(--l-blue) bg-blue-50 px-1.5 py-1 text-[10px] font-semibold leading-tight text-(--l-blue-deep)"
            style={{ gridColumn: block.day + 1, gridRow: `${block.start + 1} / span ${block.span}` }}
          >
            {block.name}
          </span>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-700">
        <HiOutlineEnvelope className="h-4 w-4" />
        Reminder sent to Lina Farah for tomorrow
      </div>
    </div>
  );
}

function FinancesMock() {
  const paid = SAMPLE_TREATMENT.payments.reduce((sum, p) => sum + p.amount, 0);
  const owed = SAMPLE_TREATMENT.total - paid;
  return (
    <div className="rounded-xl bg-white p-4 shadow-[0_8px_20px_-16px_rgba(15,23,42,0.4)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] text-slate-500">{SAMPLE_TREATMENT.patient}</p>
          <p className="font-heading text-[15px] font-semibold text-(--l-ink)">{SAMPLE_TREATMENT.title}</p>
        </div>
        <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
          Owes {SAMPLE_CURRENCY}
          {owed}
        </span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-(--l-blue)" style={{ width: `${(paid / SAMPLE_TREATMENT.total) * 100}%` }} />
      </div>
      <p className="mt-1.5 text-[11px] text-slate-500">
        {SAMPLE_CURRENCY}
        {paid} paid of {SAMPLE_CURRENCY}
        {SAMPLE_TREATMENT.total}
      </p>
      <ul className="mt-3 space-y-1.5">
        {SAMPLE_TREATMENT.payments.map((payment) => (
          <li key={payment.date} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-[12px]">
            <span className="text-slate-600">
              {payment.date} · {payment.method}
            </span>
            <span className="font-semibold text-(--l-ink)">
              {SAMPLE_CURRENCY}
              {payment.amount}
            </span>
          </li>
        ))}
      </ul>
      <span className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-[11px] font-semibold text-white">
        <FaWhatsapp className="h-3.5 w-3.5" />
        Send receipt
      </span>
    </div>
  );
}

function ReportsMock() {
  const max = Math.max(...SAMPLE_MONTHS.map((m) => m.value));
  return (
    <div className="rounded-xl bg-white p-4 shadow-[0_8px_20px_-16px_rgba(15,23,42,0.4)]">
      <div className="flex gap-4">
        <div>
          <p className="text-[11px] text-slate-500">Money in</p>
          <p className="font-heading text-lg font-semibold text-(--l-ink)">{SAMPLE_CURRENCY}8,420</p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500">Owed</p>
          <p className="font-heading text-lg font-semibold text-(--l-ink)">{SAMPLE_CURRENCY}3,180</p>
        </div>
      </div>
      <div className="mt-4 flex h-28 items-end gap-2">
        {SAMPLE_MONTHS.map((month, i) => (
          <div key={month.label} className="flex flex-1 flex-col items-center gap-1.5">
            <div
              className={cn("w-full rounded-t-md", i === SAMPLE_MONTHS.length - 1 ? "bg-(--l-blue)" : "bg-blue-100")}
              style={{ height: `${(month.value / max) * 100}%` }}
            />
            <span className="text-[10px] text-slate-500">{month.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DentalMock() {
  const teeth = Array.from({ length: 32 }, (_, i) => i);
  return (
    <div className="rounded-xl bg-white p-4 shadow-[0_8px_20px_-16px_rgba(15,23,42,0.4)]">
      <div className="grid grid-cols-16 gap-1">
        {teeth.map((tooth) => {
          const mark = SAMPLE_TEETH[tooth];
          return (
            <span
              key={tooth}
              className={cn(
                "aspect-[3/4] rounded-[40%] border",
                tooth >= 16 && "rounded-t-md",
                mark === "done" && "border-(--l-blue) bg-(--l-blue)",
                mark === "planned" && "border-amber-400 bg-amber-100",
                !mark && "border-slate-200 bg-slate-50",
              )}
            />
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-(--l-blue)" /> Done
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-400" /> Planned
        </span>
        <span className="ml-auto text-slate-500">Saved with the 16 Dec visit</span>
      </div>
    </div>
  );
}

/** A therapy patient's plan: sessions on one side, what is paid and owed on the other. */
export function TherapyMock() {
  const plan = SAMPLE_THERAPY_PLAN;
  const paid = plan.sessions.reduce((sum, s) => sum + s.paid, 0);
  return (
    <div aria-hidden="true" className="rounded-2xl bg-white p-4 text-left shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Initials>LF</Initials>
          <div>
            <p className="text-[13px] font-semibold text-(--l-ink)">{plan.patient}</p>
            <p className="text-[11px] text-slate-500">with {plan.therapist}</p>
          </div>
        </div>
        <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
          Owes {SAMPLE_CURRENCY}
          {plan.total - paid}
        </span>
      </div>
      <div className="mt-4 flex items-baseline justify-between text-[12px]">
        <span className="font-heading font-semibold text-(--l-ink)">{plan.title}</span>
        <span className="text-slate-500">
          {SAMPLE_CURRENCY}
          {paid} paid of {SAMPLE_CURRENCY}
          {plan.total}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-(--l-blue)" style={{ width: `${(paid / plan.total) * 100}%` }} />
      </div>
      <ul className="mt-4 space-y-1.5">
        {plan.sessions.map((session) => (
          <li key={session.date} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 text-[12px]">
            <span className="w-20 shrink-0 font-semibold text-(--l-ink)">{session.date}</span>
            <span className="min-w-0 flex-1 truncate text-slate-500">
              {session.time} · {session.minutes} min
            </span>
            {session.paid > 0 ? (
              <span className="font-semibold text-(--l-ink)">
                {SAMPLE_CURRENCY}
                {session.paid}
              </span>
            ) : (
              <StatusDot status={session.status} />
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-700">
        <HiOutlineEnvelope className="h-4 w-4" />
        Reminder for the next session goes out the day before
      </p>
    </div>
  );
}

const MODULE_MOCKS: Record<LandingModule["mock"], () => React.ReactElement> = {
  patients: PatientsMock,
  calendar: CalendarMock,
  finances: FinancesMock,
  reports: ReportsMock,
  dental: DentalMock,
};

/** The picture beside a module card. */
export function ModuleMock({ kind }: { kind: LandingModule["mock"] }) {
  const Mock = MODULE_MOCKS[kind];
  return (
    <div aria-hidden="true" className="w-full max-w-sm">
      <Mock />
    </div>
  );
}
