"use client";

import { useActionState, useState } from "react";
import { HiOutlineInformationCircle } from "react-icons/hi2";
import { MAX_PAYMENT_MONTHS, PAYMENT_MONTH_CHOICES, SUBSCRIPTION_PAYMENT_METHODS } from "@/config/subscriptions";
import { nextPeriod } from "@/lib/subscription";
import { formatDate } from "@/lib/patient-format";
import type { PickerOption } from "@/lib/clinic-options";
import type { PaymentFormState } from "@/lib/subscription-form";
import { Select } from "@/components/ui/select";
import { FieldError, FormAlert, SubmitButton, inputClass, labelClass } from "@/components/ui/form-field";

export interface RecordPaymentFormProps {
  action: (state: PaymentFormState, formData: FormData) => Promise<PaymentFormState>;
  /** The clinic's currency, preselected */
  currency: string;
  currencies: PickerOption[];
  /** The clinic's current paid-until date, for the preview */
  paidUntil: string | null;
  /** Today (UTC), from the server so the preview matches when hydrating */
  today: string;
}

const monthLabel = (n: number) => (n === 1 ? "1 month" : `${n} months`);

/**
 * Records money a clinic paid outside the platform. Shows, before saving,
 * which days the payment will cover and the new "paid until".
 */
export function RecordPaymentForm({ action, currency, currencies, paidUntil, today }: RecordPaymentFormProps) {
  const [state, formAction] = useActionState(action, {});
  const [months, setMonths] = useState<number>(PAYMENT_MONTH_CHOICES[0]);
  const errors = state.fieldErrors ?? {};
  const period = nextPeriod(paidUntil, today, months);
  const monthChoices = Array.from({ length: MAX_PAYMENT_MONTHS }, (_, i) => i + 1);

  return (
    <form action={formAction} noValidate className="space-y-5">
      <FormAlert>{state.error}</FormAlert>
      {state.success && (
        <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          {state.success}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="amount" className={labelClass}>
            Amount received
          </label>
          <input id="amount" name="amount" inputMode="decimal" autoComplete="off" placeholder="0.00" aria-invalid={!!errors.amount} className={inputClass(!!errors.amount)} />
          <FieldError id="amount-error" messages={errors.amount} />
        </div>
        <div>
          <label htmlFor="currency" className={labelClass}>
            Currency
          </label>
          <Select id="currency" name="currency" defaultValue={currency} invalid={!!errors.currency}>
            {currencies.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
          <FieldError id="currency-error" messages={errors.currency} />
        </div>
        <div>
          <label htmlFor="months" className={labelClass}>
            Pays for
          </label>
          <Select id="months" name="months" value={String(months)} onChange={(e) => setMonths(Number(e.target.value))} invalid={!!errors.months}>
            {monthChoices.map((n) => (
              <option key={n} value={n}>
                {monthLabel(n)}
              </option>
            ))}
          </Select>
          <FieldError id="months-error" messages={errors.months} />
        </div>
        <div>
          <label htmlFor="paid_on" className={labelClass}>
            Received on
          </label>
          <input id="paid_on" name="paid_on" type="date" defaultValue={today} max={today} aria-invalid={!!errors.paid_on} className={inputClass(!!errors.paid_on)} />
          <FieldError id="paid_on-error" messages={errors.paid_on} />
        </div>
        <div>
          <label htmlFor="method" className={labelClass}>
            Paid by
          </label>
          <Select id="method" name="method" defaultValue={SUBSCRIPTION_PAYMENT_METHODS[0]} invalid={!!errors.method}>
            {SUBSCRIPTION_PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
          <FieldError id="method-error" messages={errors.method} />
        </div>
        <div>
          <label htmlFor="note" className={labelClass}>
            Note <span className="ml-1 font-medium text-slate-400">(optional)</span>
          </label>
          <input id="note" name="note" autoComplete="off" maxLength={500} placeholder="Reference, invoice number…" aria-invalid={!!errors.note} className={inputClass(!!errors.note)} />
          <FieldError id="note-error" messages={errors.note} />
        </div>
      </div>

      <p className="flex items-start gap-2 rounded-md bg-slate-100 px-3 py-2.5 text-sm text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
        <HiOutlineInformationCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>
          Covers <strong>{formatDate(period.start, "long")}</strong> to <strong>{formatDate(period.end, "long")}</strong>
          {paidUntil && paidUntil >= today ? " (added after the period already paid)" : ""}. Paid until becomes{" "}
          <strong>{formatDate(period.end, "long")}</strong>.
        </span>
      </p>

      <div className="flex justify-end">
        <SubmitButton label="Record payment" pendingLabel="Recording..." />
      </div>
    </form>
  );
}
