import type { ReactNode } from "react";
import type { IconType } from "react-icons";
import {
  HiOutlineBuildingOffice2,
  HiOutlineCalendarDays,
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineEnvelope,
  HiOutlineShieldCheck,
  HiOutlineUser,
} from "react-icons/hi2";
import Link from "next/link";
import { loadMyAccess } from "@/lib/access-page";
import { modulesForRole } from "@/lib/permission-grid";
import { PERMISSION_ACTIONS, PERMISSION_ACTION_LABELS, type PermissionGrid } from "@/config/permissions";
import { PATHS } from "@/config/path";
import { ROLE_LABEL } from "@/config/roles";
import { UserRole } from "@/types/users";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { changePasswordAction } from "@/actions/change-password";

const ROLE_HINT: Record<UserRole, string> = {
  [UserRole.SuperAdmin]: "Manages clinics and users across the whole platform.",
  [UserRole.Admin]: "Runs their clinic with the access they were given.",
  [UserRole.Staff]: "Works day to day inside their clinic.",
};

const card = "rounded-md border border-slate-300/50 dark:border-slate-800/80 bg-white dark:bg-slate-900/70";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

function Detail({ icon: Icon, label, children }: { icon: IconType; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-800 first:border-t-0 sm:[&:nth-child(2)]:border-t-0">
      <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
      <div className="min-w-0">
        <dt className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</dt>
        <dd className="mt-1 break-words text-sm sm:text-base font-medium text-slate-800 dark:text-white">{children}</dd>
      </div>
    </div>
  );
}

/** Read-only "what you can do": each module they can view, with its allowed actions. */
function AccessSummary({ role, grid }: { role: UserRole; grid: PermissionGrid }) {
  if (role === UserRole.SuperAdmin) {
    return <p className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">Everything, in every clinic.</p>;
  }
  const visible = modulesForRole(role).filter((m) => grid[m].can_view);
  if (visible.length === 0) {
    return (
      <p className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
        Nothing yet. Ask the person who added you to give you access.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-slate-200 dark:divide-slate-800">
      {visible.map((module) => (
        <li key={module} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-white">
            <HiOutlineCheckCircle aria-hidden="true" className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            {module}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {PERMISSION_ACTIONS.filter((a) => grid[module][a]).map((a) => PERMISSION_ACTION_LABELS[a]).join(" · ")}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Server Component: Account
 *
 * The signed-in user's own profile and access, from loadMyAccess (GET
 * /api/auth/me, shared with the layout: one call per request), with a form to
 * change their own password (?password=changed: done). Shared by the clinic
 * workspace (/account) and the platform (/platform/account).
 */
export default async function AccountPage({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  const { password } = await searchParams;
  const data = await loadMyAccess();

  if (!data) {
    return (
      <p
        role="alert"
        className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
      >
        Couldn&apos;t load your account. Refresh the page to try again.
      </p>
    );
  }

  const { me: user, clinic, grid } = data;
  const role = user.role as UserRole;
  const initials = `${user.first_name[0] ?? ""}${user.last_name[0] ?? ""}`.toUpperCase();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">Account</h1>
        <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-1">
          Your profile and access on BienSync.
        </p>
      </div>

      {/* Identity */}
      <section className={`${card} flex flex-col sm:flex-row sm:items-center gap-5 p-6`}>
        <div
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-blue-700 text-xl font-extrabold text-white shadow-[0_8px_16px_-4px_rgba(38,98,240,0.25)]"
        >
          {initials}
        </div>
        <div className="min-w-0">
          <h2 className="break-words text-xl font-extrabold text-slate-800 dark:text-white">
            {user.first_name} {user.last_name}
          </h2>
          <p className="break-all text-sm text-slate-500 dark:text-slate-400">{user.email}</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{ROLE_LABEL[role]}</p>
        </div>
      </section>

      {/* Details */}
      <section className={card} aria-labelledby="account-details">
        <h2
          id="account-details"
          className="border-b border-slate-200 dark:border-slate-800 px-6 py-4 text-sm font-bold text-slate-700 dark:text-slate-300"
        >
          Profile details
        </h2>
        <dl className="grid sm:grid-cols-2">
          <Detail icon={HiOutlineUser} label="Full name">
            {user.first_name} {user.last_name}
          </Detail>
          <Detail icon={HiOutlineEnvelope} label="Email">
            {user.email}
          </Detail>
          <Detail icon={HiOutlineShieldCheck} label="Role">
            {role}
            <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">{ROLE_HINT[role]}</span>
          </Detail>
          <Detail icon={HiOutlineBuildingOffice2} label="Clinic">
            {clinic ? (
              <>
                {clinic.name}
                <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">{clinic.clinic_type}</span>
              </>
            ) : (
              "All clinics (platform)"
            )}
          </Detail>
          <Detail icon={HiOutlineCalendarDays} label="Member since">
            {formatDate(user.created_at)}
          </Detail>
          <Detail icon={HiOutlineClock} label="Last updated">
            {formatDate(user.updated_at)}
          </Detail>
        </dl>
      </section>

      {/* Access (read-only): helps Staff see why something is not available */}
      <section className={card} aria-labelledby="account-access">
        <h2
          id="account-access"
          className="border-b border-slate-200 dark:border-slate-800 px-6 py-4 text-sm font-bold text-slate-700 dark:text-slate-300"
        >
          What you can do
        </h2>
        <AccessSummary role={role} grid={grid} />
      </section>
      {/* Open-source notices (the dental chart's license asks for it) */}
      <p className="text-xs text-slate-400">
        BienSync uses open-source software.{" "}
        <Link href={PATHS.licenses} className="underline hover:text-primary">
          Open-source licenses
        </Link>
      </p>

      {/* Password */}
      <section className={card} aria-labelledby="account-password">
        <h2
          id="account-password"
          className="border-b border-slate-200 dark:border-slate-800 px-6 py-4 text-sm font-bold text-slate-700 dark:text-slate-300"
        >
          Password
        </h2>
        <div className="space-y-4 p-6">
          {password === "changed" && (
            <p
              role="status"
              className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              <HiOutlineCheckCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              Password changed. You are still signed in here; your other devices were signed out.
            </p>
          )}
          {/* The SuperAdmin's Account page is the platform one */}
          <ChangePasswordForm action={changePasswordAction.bind(null, role === UserRole.SuperAdmin ? "platform" : "clinic")} />
        </div>
      </section>
    </div>
  );
}
