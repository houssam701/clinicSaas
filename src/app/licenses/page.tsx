import type { Metadata } from "next";
import { Logo } from "@/components/shared/Logo";
import { PATHS } from "@/config/path";
import { ODONTOGRAM_NOTICES } from "@/legal/odontogram-notices";

export const metadata: Metadata = { title: "Open-source licenses | BienSync" };

const card = "rounded-md border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900";
const pre = "mt-3 max-h-96 overflow-auto whitespace-pre-wrap rounded bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 dark:bg-slate-950 dark:text-slate-300";

/**
 * Server Component: Open-source licenses
 *
 * The notices of open-source software shipped in BienSync that asks for them
 * (today: react-advanced-odontogram, MIT, used for the dental chart). Public.
 */
export default function LicensesPage() {
  const o = ODONTOGRAM_NOTICES;
  return (
    <main className="min-h-screen bg-bgColor px-4 py-10 font-sans dark:bg-slate-950">
      <div className="mx-auto max-w-3xl space-y-6">
        <Logo size="md" href={PATHS.home} />
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-800 dark:text-white">Open-source licenses</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">BienSync uses open-source software. These are its licenses and notices.</p>
        </div>
        <section className={card}>
          <h2 className="font-bold text-slate-800 dark:text-white">
            {o.name} <span className="font-medium text-slate-500">{o.version}</span>
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">The interactive dental chart for dentistry clinics.</p>
          <pre className={pre}>{o.license}</pre>
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold text-primary">Third-party notices bundled with it</summary>
            <pre className={pre}>{o.thirdParty}</pre>
          </details>
        </section>
      </div>
    </main>
  );
}
