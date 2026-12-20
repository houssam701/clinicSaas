import type { IconType } from "react-icons";
import {
  HiOutlineBanknotes,
  HiOutlineCalendarDays,
  HiOutlineChartBar,
  HiOutlineClipboardDocumentList,
  HiOutlineClock,
  HiOutlineDocumentText,
  HiOutlineEnvelope,
  HiOutlineFingerPrint,
  HiOutlineLockClosed,
  HiOutlineShieldCheck,
  HiOutlineSquares2X2,
  HiOutlineUserGroup,
  HiOutlineUsers,
} from "react-icons/hi2";
import { TRIAL_DAYS } from "./subscriptions";

/**
 * Everything the public landing page says, in one place.
 * Every claim here must be true of the product today: no invented clinics,
 * quotes or usage figures.
 */

/** Anchors of the landing page sections (links use PATHS.homeSection(id)). */
export const LANDING_SECTION = {
  features: "features",
  modules: "modules",
  specialties: "specialties",
  start: "how-to-start",
  security: "security",
  faq: "faq",
  contact: "contact",
} as const;

export const LANDING_NAV: { label: string; section: string }[] = [
  { label: "Features", section: LANDING_SECTION.features },
  { label: "Modules", section: LANDING_SECTION.modules },
  { label: "Therapy & dental", section: LANDING_SECTION.specialties },
  { label: "How to start", section: LANDING_SECTION.start },
  { label: "FAQ", section: LANDING_SECTION.faq },
  { label: "Contact", section: LANDING_SECTION.contact },
];

/** Subject line of the "Book a demo" email. */
export const DEMO_EMAIL_SUBJECT = "BienSync demo for our clinic";

/**
 * What search engines and AI assistants read: the page title, description and
 * structured data (LandingStructuredData). Keep it in step with the page.
 */
export const LANDING_SEO = {
  title: "BienSync: Clinic Software for Therapy and Dental Clinics",
  description:
    "Web-based clinic software for therapy, physiotherapy and dental clinics: patient files, appointments with email reminders, treatments, payments, receipts and reports in one place.",
  audience: "Therapy, physiotherapy and dental clinics",
  features: [
    "Patient files with medical history and documents",
    "Appointment calendar per doctor or therapist, with email reminders",
    "Treatments, payments in parts and printable or WhatsApp receipts",
    "Reports on money in, money owed and appointments",
    "Dental charts with a saved version per visit (dental clinics)",
    "Access per team member and an activity log",
  ],
};

export const LANDING_HERO = {
  word: "BienSync",
  /** Under the wordmark: says in plain words what the page is about */
  subtitle: "Clinic software for therapy, physiotherapy and dental clinics",
  tagline: "Patients, appointments and finances in one calm place your whole team can use.",
  modulesCount: 4,
  modulesLine: "core modules: patients, appointments, finances and reports.",
};

export interface LandingFeature {
  icon: IconType;
  title: string;
  text: string;
}

/** The three-cell strip under the hero (the middle one is highlighted). */
export const LANDING_STRIP: LandingFeature[] = [
  {
    icon: HiOutlineUsers,
    title: "Patient files",
    text: "Contact details, medical history and documents for every patient, found in seconds.",
  },
  {
    icon: HiOutlineCalendarDays,
    title: "Appointments",
    text: "A calendar for each doctor or therapist, day and week views, and email reminders before every visit.",
  },
  {
    icon: HiOutlineBanknotes,
    title: "Treatments & payments",
    text: "Record treatments, take payments in parts, and print the receipt or send it on WhatsApp.",
  },
];

export const LANDING_ABOUT = {
  eyebrow: "Why BienSync",
  heading: "Less paperwork. More time with your patients.",
  text: "BienSync replaces the notebook, the spreadsheet and the shared folder with one workspace in the browser. The front desk, the doctors and therapists, and the clinic owner all look at the same, up-to-date picture.",
  points: [
    {
      icon: HiOutlineUserGroup,
      title: "Access that fits each role",
      text: "Clinic admins choose what every team member can see and change, module by module.",
    },
    {
      icon: HiOutlineClipboardDocumentList,
      title: "Nothing goes unrecorded",
      text: "An activity log keeps who did what and when. It can be read, never edited.",
    },
  ] satisfies LandingFeature[],
};

export interface LandingModule {
  number: string;
  icon: IconType;
  title: string;
  text: string;
  points: string[];
  mock: "patients" | "calendar" | "finances" | "reports" | "dental";
}

export const LANDING_MODULES_INTRO = {
  eyebrow: "What's inside",
  heading: "Every part of the clinic, connected.",
};

export const LANDING_MODULES: LandingModule[] = [
  {
    number: "01",
    icon: HiOutlineUsers,
    title: "Patients",
    text: "One file per patient: details, medical history, documents and every visit.",
    points: ["Search by name or phone", "Documents kept in private storage", "Their appointments and balance at a glance"],
    mock: "patients",
  },
  {
    number: "02",
    icon: HiOutlineCalendarDays,
    title: "Appointments",
    text: "See the day at a glance, book in a few clicks, and let reminders do the calling.",
    points: ["Calendar and list views", "Email reminders on your schedule", "Patients can opt out in one click"],
    mock: "calendar",
  },
  {
    number: "03",
    icon: HiOutlineBanknotes,
    title: "Finances",
    text: "Treatments, what was paid, what is still owed, in your clinic's own currency.",
    points: ["Pay in full, in parts, or later", "Printable receipts", "Send the receipt on WhatsApp"],
    mock: "finances",
  },
  {
    number: "04",
    icon: HiOutlineChartBar,
    title: "Reports",
    text: "Money in, money owed and appointments for any period, for the people allowed to see them.",
    points: ["This week, month or any dates", "Per doctor and per status", "Guarded by its own permission"],
    mock: "reports",
  },
  {
    number: "05",
    icon: HiOutlineSquares2X2,
    title: "Dental charts",
    text: "For dentistry clinics: a full chart per patient, with its history and the visit it belongs to.",
    points: ["A saved version per visit", "Nobody overwrites someone else's save", "Look back at any past chart"],
    mock: "dental",
  },
];

/**
 * What each kind of clinic gets. A clinic's type is set when its workspace is
 * opened; therapy clinics get every module except dental charts. Only list
 * what the product does today (no session notes, exercise plans or repeat
 * bookings yet).
 */
export const LANDING_SPECIALTIES_INTRO = {
  eyebrow: "Made for your specialty",
  heading: "Therapy or dental, it fits the way you work.",
  text: "Every clinic gets patients, appointments, finances and reports. The workspace is set up for your kind of clinic from day one.",
};

export const LANDING_THERAPY = {
  label: "Therapy & physiotherapy",
  heading: "Every session booked, reminded and paid.",
  text: "Patients come back week after week. BienSync keeps their sessions, their plan and what they owe on one page.",
  points: [
    {
      icon: HiOutlineClock,
      title: "Sessions your length",
      text: "From 15 minutes to 2 hours, on each therapist's own calendar, by day or by week.",
    },
    {
      icon: HiOutlineEnvelope,
      title: "Fewer missed sessions",
      text: "Reminder emails go out before every session. Patients can opt out in one click.",
    },
    {
      icon: HiOutlineBanknotes,
      title: "Plans paid over time",
      text: "Price a treatment plan once and take payments at each visit, or charge a single session.",
    },
    {
      icon: HiOutlineDocumentText,
      title: "History and documents",
      text: "Allergies, conditions and medications, plus referrals and reports as PDF, image or Word files.",
    },
  ] satisfies LandingFeature[],
};

export const LANDING_DENTAL = {
  label: "Dental",
  heading: "A dental chart for every patient.",
  points: ["The full chart, with what is done and what is planned", "A saved version for each visit", "Every past chart, one click away"],
};

export const LANDING_EVERY_CLINIC = {
  label: "Every clinic",
  heading: "The same strong core for all.",
  points: ["Patient files", "Calendar and reminders", "Treatments, payments and receipts", "Reports", "Team access and activity log"],
};

/** Words that scroll in the band between sections. */
export const LANDING_MARQUEE = [
  "Patients",
  "Appointments",
  "Therapy sessions",
  "Reminders",
  "Treatments",
  "Payments",
  "Receipts",
  "Reports",
  "Dental charts",
  "Activity log",
  "Team access",
];

export const LANDING_STEPS_INTRO = {
  eyebrow: "How to start",
  heading: "From first call to first appointment.",
};

export const LANDING_STEPS: { title: string; text: string }[] = [
  { title: "Tell us about your clinic", text: "We open your workspace with your clinic's name, time zone and currency." },
  { title: "Invite your team", text: "Add your doctors or therapists and the front desk, and choose what each of them can do." },
  { title: "Bring in your patients", text: "Add patients as they come and book their first appointments." },
  { title: "Run your day", text: "Treatments, payments, reminders and reports, all in one place." },
];

export const LANDING_SECURITY = {
  eyebrow: "Built with care",
  heading: "Your clinic's data, handled carefully.",
  items: [
    {
      icon: HiOutlineLockClosed,
      title: "Private documents",
      text: "Files are stored privately and opened through short-lived links, only by people with access.",
    },
    {
      icon: HiOutlineFingerPrint,
      title: "Protected sign-in",
      text: "Strongly hashed passwords, limits on repeated attempts and one-time reset links.",
    },
    {
      icon: HiOutlineShieldCheck,
      title: "Never deleted for you",
      text: "If a subscription ends, the clinic becomes read-only. Nothing is removed, and renewing restores it all.",
    },
  ] satisfies LandingFeature[],
};

/** Counted up when they scroll into view. */
export const LANDING_STATS: { value: number; suffix?: string; label: string }[] = [
  { value: TRIAL_DAYS, suffix: " days", label: "free trial for every new clinic" },
  { value: 0, label: "installs: it runs in any browser" },
  { value: 3, label: "ways to see the calendar: day, week and list" },
];

export const LANDING_FAQ_INTRO = {
  eyebrow: "Questions",
  heading: "Frequently asked questions.",
};

export const LANDING_FAQ: { question: string; answer: string }[] = [
  {
    question: "Do we need to install anything?",
    answer: "No. BienSync runs in the browser on computers, tablets and phones. Sign in and you are at work.",
  },
  {
    question: "Is there a free trial?",
    answer: `Yes. Every new clinic starts with a ${TRIAL_DAYS}-day free trial with every module.`,
  },
  {
    question: "Which clinics is it for?",
    answer: "Therapy and physiotherapy clinics, and dental clinics. Every clinic gets patients, appointments, finances and reports; dental clinics also get dental charts.",
  },
  {
    question: "Does it fit therapy and physiotherapy sessions?",
    answer: "Yes. Book sessions from 15 minutes to 2 hours on each therapist's calendar, remind patients by email, and charge per session or for a whole treatment plan paid across visits.",
  },
  {
    question: "Can every team member see everything?",
    answer: "Only if you want them to. Clinic admins choose, module by module, what each person can view, add, edit or remove.",
  },
  {
    question: "What happens if our subscription ends?",
    answer: "Your clinic becomes read-only: you can still sign in, view and download. Nothing is deleted, and renewing restores everything.",
  },
  {
    question: "How do we pay?",
    answer: "Write to us and we will agree on a plan with you. Payments are arranged directly with the BienSync team.",
  },
];

export const LANDING_CTA = {
  heading: "Ready to bring your clinic into sync?",
  text: "Tell us about your clinic and we will set up your workspace and walk your team through it.",
};
