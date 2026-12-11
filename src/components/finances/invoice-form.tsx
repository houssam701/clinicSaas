"use client";

import React, { useActionState, useState } from "react";
import Link from "next/link";
import type { IconType } from "react-icons";
import { HiCheckCircle, HiOutlineBanknotes, HiOutlineCalendarDays, HiOutlineChartPie } from "react-icons/hi2";
import type { InvoiceFormState } from "@/lib/finance-form";
import { FieldError, FormAlert, SubmitButton, inputClass, labelClass } from "@/components/ui/form-field";
import { Select } from "@/components/ui/select";
import { PatientPicker } from "@/components/appointments/patient-picker";
import { PAYMENT_METHOD_LABELS, PaymentMethod } from "@/types/invoices";
import { formatMoney, toCents } from "@/lib/money";
import { cn } from "@/lib/utils";

type PaidNow = "nothing" | "all" | "part";

const PAID_NOW_OPTIONS: { value: PaidNow; label: string; hint: string; icon: IconType }[] = [
  { value: "nothing", label: "Pay later", hint: "Save the full cost as owed. Record payments when they come.", icon: HiOutlineCalendarDays },
  { value: "part", label: "Part now, rest later", hint: "A first payment today. The rest stays owed.", icon: HiOutlineChartPie },
  { value: "all", label: "Paid in full", hint: "The whole cost is paid today.", icon: HiOutlineBanknotes },
];

/** Cents of a typed amount, or null while it is empty or not a number yet. */
function centsOf(text: string): number | null {
  try {
    return text.trim() ? toCents(text) : null;
  } catch {
    return null;
  }
}

export interface InvoiceFormProps {
  action: (state: InvoiceFormState, formData: FormData) => Promise<InvoiceFormState>;
  /** Prefilled patient (from their page or an appointment) */
  patient: { id: string; name: string } | null;
  /** The appointment this treatment comes from, if any */
  appointmentId?: string;
  /** The clinic's currency code, shown next to amounts */
  currency?: string;
  cancelHref: string;
}

/**
 * New treatment in three steps: who and what, the full cost, and what was
 * paid today (nothing, part, or all of it). A summary under the steps shows
 * what the patient will still owe; later payments go on the treatment page.
 */
export function InvoiceForm({ action, patient, appointmentId, currency, cancelHref }: InvoiceFormProps) {
  const [state, formAction] = useActionState(action, {});
  // Controlled so React 19 does not clear the fields after a failed attempt
  const [values, setValues] = useState({ title: "", total_amount: "", due_date: "", part: "", payment_method: PaymentMethod.Cash as string });
  const [paidNow, setPaidNow] = useState<PaidNow>("nothing");
  const set =
    (field: keyof typeof values) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setValues((prev) => ({ ...prev, [field]: e.target.value }));

  const errors = state.fieldErrors ?? {};
  const paidValue = paidNow === "all" ? values.total_amount : paidNow === "part" ? values.part : "";
  const unit = currency ? <span className="ml-1 font-medium text-slate-400">({currency})</span> : null;

  // Live summary; amounts are only formatted once typed, so the server render never formats money
  const totalCents = centsOf(values.total_amount);
  const paidCents = paidNow === "all" ? totalCents : paidNow === "part" ? centsOf(values.part) : 0;
  const owedCents = totalCents !== null && paidCents !== null ? totalCents - paidCents : null;
  const partTooBig = paidNow === "part" && owedCents !== null && owedCents <= 0;
  const money = (cents: number | null) => (cents === null ? "—" : formatMoney(cents, currency));
  const owesLater = paidNow !== "all";

  return (
    <form action={formAction} className="space-y-8" noValidate>
      <FormAlert>{state.error}</FormAlert>
      {appointmentId && <input type="hidden" name="appointment_id" value={appointmentId} />}
      <input type="hidden" name="paid_now" value={paidValue} />

      {/* 1. Who and what */}
      <section className="space-y-5">
        <StepHeading step={1}>Patient and treatment</StepHeading>
        <div>
          <p className={labelClass}>Patient</p>
          <PatientPicker name="patient_id" initial={patient} invalid={!!errors.patient_id} describedBy={errors.patient_id ? "patient-error" : undefined} />
          <FieldError id="patient-error" messages={errors.patient_id} />
        </div>
        <div>
          <label htmlFor="title" className={labelClass}>
            Treatment
          </label>
          <input
            id="title"
            name="title"
            value={values.title}
            onChange={set("title")}
            placeholder="What is charged"
            aria-invalid={!!errors.title || undefined}
            aria-describedby={errors.title ? "title-error" : undefined}
            className={inputClass(!!errors.title)}
          />
          <FieldError id="title-error" messages={errors.title} />
        </div>
      </section>

      {/* 2. The full cost */}
      <section className="space-y-5">
        <StepHeading step={2} hint="The whole price, even if it is paid later.">
          Total cost
        </StepHeading>
        <div className="sm:max-w-xs">
          <label htmlFor="total_amount" className={labelClass}>
            Total cost{unit}
          </label>
          <input
            id="total_amount"
            name="total_amount"
            inputMode="decimal"
            autoComplete="off"
            value={values.total_amount}
            onChange={set("total_amount")}
            placeholder="0.00"
            aria-invalid={!!errors.total_amount || undefined}
            aria-describedby={errors.total_amount ? "total-error" : undefined}
            className={inputClass(!!errors.total_amount, "tabular-nums text-lg sm:text-lg font-bold")}
          />
          <FieldError id="total-error" messages={errors.total_amount} />
        </div>
      </section>

      {/* 3. What was paid today */}
      <section className="space-y-5">
        <fieldset>
          <legend className="w-full">
            <StepHeading step={3}>Did the patient pay anything today?</StepHeading>
          </legend>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {PAID_NOW_OPTIONS.map((option) => {
              const checked = paidNow === option.value;
              const Icon = option.icon;
              return (
                <label
                  key={option.value}
                  className={cn(
                    "relative flex gap-3 rounded-lg border-2 p-4 transition-all duration-150 sm:flex-col sm:gap-2",
                    "has-[input:focus-visible]:ring-4 has-[input:focus-visible]:ring-primary/25",
                    checked
                      ? "border-primary bg-primary/10 dark:bg-primary/20"
                      : "border-slate-200 bg-white hover:border-primary/40 hover:bg-primary/5 dark:border-slate-700 dark:bg-slate-900"
                  )}
                >
                  <input
                    type="radio"
                    name="paid_choice"
                    value={option.value}
                    checked={checked}
                    onChange={() => setPaidNow(option.value)}
                    className="sr-only"
                  />
                  <span
                    className={cn(
                      "flex h-10 w-10 flex-none items-center justify-center rounded-md",
                      checked ? "bg-primary text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 pr-6 sm:pr-0">
                    <span className={cn("block text-sm font-bold", checked ? "text-primary" : "text-slate-800 dark:text-white")}>{option.label}</span>
                    <span className="mt-1 block text-sm text-slate-600 dark:text-slate-300">{option.hint}</span>
                  </span>
                  {checked ? (
                    <HiCheckCircle className="absolute right-3 top-3 h-6 w-6 text-primary" aria-hidden="true" />
                  ) : (
                    <span className="absolute right-3 top-3 h-5 w-5 rounded-full border-2 border-slate-300 dark:border-slate-600" aria-hidden="true" />
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* Only the fields the chosen option needs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {paidNow === "part" && (
            <div>
              <label htmlFor="part" className={labelClass}>
                Amount paid today{unit}
              </label>
              <input
                id="part"
                inputMode="decimal"
                autoComplete="off"
                value={values.part}
                onChange={set("part")}
                placeholder="0.00"
                aria-invalid={partTooBig || !!errors.paid_now || undefined}
                aria-describedby={partTooBig || errors.paid_now ? "part-error" : undefined}
                className={inputClass(partTooBig || !!errors.paid_now, "tabular-nums")}
              />
              <FieldError
                id="part-error"
                messages={partTooBig ? ["That is the whole cost or more. Choose “Paid in full” instead."] : errors.paid_now}
              />
            </div>
          )}
          {paidNow !== "nothing" && (
            <div>
              <label htmlFor="payment_method" className={labelClass}>
                Paid by
              </label>
              <Select id="payment_method" name="payment_method" value={values.payment_method} onChange={set("payment_method")} invalid={!!errors.payment_method}>
                {Object.values(PaymentMethod).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </Select>
              <FieldError id="method-error" messages={errors.payment_method} />
            </div>
          )}
          {owesLater && (
            <div>
              <label htmlFor="due_date" className={labelClass}>
                Pay the rest by <span className="ml-1 font-medium text-slate-400">(optional)</span>
              </label>
              <input
                id="due_date"
                name="due_date"
                type="date"
                value={values.due_date}
                onChange={set("due_date")}
                aria-invalid={!!errors.due_date || undefined}
                aria-describedby={errors.due_date ? "due-error" : undefined}
                className={inputClass(!!errors.due_date)}
              />
              <FieldError id="due-error" messages={errors.due_date} />
            </div>
          )}
        </div>
      </section>

      {/* What this saves, in numbers */}
      <div aria-live="polite" className="rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-800/60">
        <dl className="grid grid-cols-3 gap-3 text-center sm:text-left">
          <SummaryItem label="Total cost" value={money(totalCents)} />
          <SummaryItem label="Paid today" value={money(paidCents)} />
          <SummaryItem
            label="Left to pay"
            value={money(owedCents !== null && owedCents < 0 ? null : owedCents)}
            valueClass={owedCents === null || owedCents < 0 ? undefined : owedCents > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}
          />
        </dl>
        <p className="mt-3 border-t border-slate-200 pt-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
          {owedCents === null || owedCents < 0
            ? "Enter the total cost to see what the patient will owe."
            : owedCents > 0
              ? `The patient will owe ${money(owedCents)}. Record each payment on the treatment's page when it comes in.`
              : "Nothing will be owed: the treatment is saved as paid."}
        </p>
      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        <Link
          href={cancelHref}
          className="px-4 py-2.5 text-center text-sm font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
        >
          Cancel
        </Link>
        <SubmitButton label={paidNow === "nothing" ? "Save treatment, pay later" : "Save treatment"} pendingLabel="Saving..." />
      </div>
    </form>
  );
}

function StepHeading({ step, hint, children }: { step: number; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary dark:bg-primary/20"
      >
        {step}
      </span>
      <div className="pt-0.5">
        <h2 className="text-base font-bold text-slate-800 dark:text-white">{children}</h2>
        {hint && <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{hint}</p>}
      </div>
    </div>
  );
}

function SummaryItem({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className={cn("mt-1 truncate text-base font-extrabold tabular-nums text-slate-800 sm:text-lg dark:text-white", valueClass)}>{value}</dd>
    </div>
  );
}
