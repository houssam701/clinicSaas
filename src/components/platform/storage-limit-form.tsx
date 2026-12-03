"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { StorageLimitFormState } from "@/lib/subscription-form";

/**
 * One clinic's storage limit, in GB, inline in the storage table. Empty means
 * no limit. Uploads that would go over it are refused; stored files stay.
 */
export function StorageLimitForm({
  action,
  limitGb,
  clinicName,
}: {
  action: (state: StorageLimitFormState, formData: FormData) => Promise<StorageLimitFormState>;
  /** The current limit in GB ("5"), or "" for no limit */
  limitGb: string;
  clinicName: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const error = state.fieldErrors?.storage_limit_mb?.[0] ?? state.error;
  return (
    <form action={formAction} noValidate className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        <label className="relative">
          <span className="sr-only">Storage limit for {clinicName}, in GB (empty for no limit)</span>
          <input
            name="limit_gb"
            inputMode="decimal"
            defaultValue={limitGb}
            placeholder="No limit"
            aria-invalid={!!error}
            className="h-9 w-28 rounded-md border border-slate-200 bg-white pl-3 pr-9 text-right text-sm font-medium tabular-nums text-slate-800 placeholder-slate-400 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
            GB
          </span>
        </label>
        <Button type="submit" variant="outline" size="sm" isLoading={pending} loadingText="Saving">
          Save
        </Button>
      </div>
      {error ? (
        <p role="alert" className="max-w-56 text-right text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : (
        state.success && (
          <p role="status" className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {state.success}
          </p>
        )
      )}
    </form>
  );
}
