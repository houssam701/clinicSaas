"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError, inputClass, labelClass } from "@/components/ui/form-field";
import type { TrialFormState } from "@/lib/subscription-form";

/** The last day of the clinic's free trial; empty removes the trial. */
export function TrialForm({ action, trialEndsAt }: { action: (state: TrialFormState, formData: FormData) => Promise<TrialFormState>; trialEndsAt: string | null }) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.fieldErrors ?? {};
  return (
    <form action={formAction} noValidate className="space-y-2">
      <label htmlFor="trial_ends_at" className={labelClass}>
        Free trial ends on
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id="trial_ends_at"
          name="trial_ends_at"
          type="date"
          defaultValue={trialEndsAt ?? ""}
          aria-invalid={!!errors.trial_ends_at}
          className={inputClass(!!errors.trial_ends_at, "w-auto")}
        />
        <Button type="submit" variant="outline" size="md" isLoading={pending} loadingText="Saving...">
          Save
        </Button>
      </div>
      <FieldError id="trial_ends_at-error" messages={errors.trial_ends_at} />
      <p className="text-xs text-slate-500 dark:text-slate-400" role={state.success ? "status" : undefined}>
        {state.success ?? "Change it to extend or shorten the trial. Clear it and save to remove the trial."}
      </p>
    </form>
  );
}
