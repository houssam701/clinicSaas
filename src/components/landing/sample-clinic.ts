/**
 * Made-up data for the product pictures on the landing page.
 * Never real patients: every name here is invented.
 */

export const SAMPLE_CURRENCY = "$";

export const SAMPLE_DAY = [
  { time: "09:00", name: "Maya Haddad", reason: "Check-up", status: "Completed" },
  { time: "10:30", name: "Karim Saleh", reason: "Follow-up", status: "Completed" },
  { time: "11:15", name: "Lina Farah", reason: "First visit", status: "Scheduled" },
  { time: "13:00", name: "Omar Nassar", reason: "Consultation", status: "Scheduled" },
] as const;

export const SAMPLE_TILES = [
  { label: "Appointments today", value: "8" },
  { label: "Paid today", value: `${SAMPLE_CURRENCY}1,240` },
  { label: "Still owed", value: `${SAMPLE_CURRENCY}3,180` },
];

export const SAMPLE_PATIENTS = [
  { initials: "MH", name: "Maya Haddad", detail: "Last visit 12 Dec", owes: null },
  { initials: "KS", name: "Karim Saleh", detail: "Next visit Tue 10:30", owes: `${SAMPLE_CURRENCY}120` },
  { initials: "LF", name: "Lina Farah", detail: "3 documents", owes: null },
];

/** Calendar blocks: day column (0 = Mon), start row and length in half-hours. */
export const SAMPLE_WEEK = [
  { day: 0, start: 0, span: 2, name: "M. Haddad" },
  { day: 0, start: 4, span: 3, name: "O. Nassar" },
  { day: 1, start: 1, span: 2, name: "K. Saleh" },
  { day: 2, start: 0, span: 4, name: "L. Farah" },
  { day: 2, start: 5, span: 2, name: "R. Aoun" },
  { day: 3, start: 2, span: 2, name: "S. Khoury" },
  { day: 4, start: 0, span: 2, name: "N. Daher" },
  { day: 4, start: 3, span: 3, name: "J. Mansour" },
];

export const SAMPLE_TREATMENT = {
  patient: "Karim Saleh",
  title: "Treatment plan",
  total: 450,
  payments: [
    { date: "02 Dec", amount: 200, method: "Cash" },
    { date: "16 Dec", amount: 130, method: "Card" },
  ],
};

/** Money in per month, for the reports picture. */
export const SAMPLE_MONTHS = [
  { label: "Jul", value: 52 },
  { label: "Aug", value: 61 },
  { label: "Sep", value: 48 },
  { label: "Oct", value: 70 },
  { label: "Nov", value: 66 },
  { label: "Dec", value: 84 },
];

/** Teeth that carry a mark on the sample chart (upper row index → kind). */
export const SAMPLE_TEETH: Record<number, "done" | "planned"> = { 2: "done", 5: "planned", 9: "done", 12: "planned", 19: "done", 26: "planned" };

/** A therapy patient's plan, paid at each session, for the therapy picture. */
export const SAMPLE_THERAPY_PLAN = {
  patient: "Lina Farah",
  therapist: "Rana, physiotherapist",
  title: "Treatment plan",
  total: 600,
  sessions: [
    { date: "Tue 02 Dec", time: "17:00", minutes: 45, paid: 120, status: "Completed" },
    { date: "Tue 09 Dec", time: "17:00", minutes: 45, paid: 120, status: "Completed" },
    { date: "Tue 16 Dec", time: "17:00", minutes: 45, paid: 120, status: "Completed" },
    { date: "Tue 23 Dec", time: "17:00", minutes: 45, paid: 0, status: "Scheduled" },
  ],
};
