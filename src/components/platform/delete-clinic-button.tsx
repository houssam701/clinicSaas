"use client";

import { useState, useTransition } from "react";
import { HiOutlineTrash } from "react-icons/hi2";
import { deleteClinicAction } from "@/actions/delete-clinic";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface DeleteClinicButtonProps {
  clinicId: string;
  clinicName: string;
}

/**
 * Row action that asks for confirmation, then calls deleteClinicAction.
 * Deleting a clinic cannot be undone, so the SuperAdmin types its name first;
 * the API also refuses while the clinic has patients (the error shows here).
 * The action revalidates the list, so the row disappears without a page reload.
 */
export function DeleteClinicButton({ clinicId, clinicName }: DeleteClinicButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [typedName, setTypedName] = useState("");
  const nameMatches = typedName.trim() === clinicName.trim();
  const [isPending, startTransition] = useTransition();

  const open = () => {
    setError(undefined);
    setTypedName("");
    setIsOpen(true);
  };

  const confirm = () => {
    if (!nameMatches) return;
    startTransition(async () => {
      const result = await deleteClinicAction(clinicId);
      if (result.error) setError(result.error);
      else setIsOpen(false);
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 text-xs font-semibold text-rose-600 dark:text-rose-400 shadow-xs hover:bg-rose-600 hover:border-rose-600 hover:text-white dark:hover:bg-rose-600 dark:hover:text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-500/20 transition-colors"
        aria-label={`Delete ${clinicName}`}
      >
        <HiOutlineTrash aria-hidden="true" className="h-3.5 w-3.5" />
        Delete
      </button>

      <ConfirmDialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        onConfirm={confirm}
        isPending={isPending}
        error={error}
        icon={HiOutlineTrash}
        title={`Delete ${clinicName}?`}
        description="Its admins and staff, appointments, invoices and payments are deleted with it. This cannot be undone. A clinic that still has patients cannot be deleted."
        confirmLabel="Delete clinic"
        pendingLabel="Deleting..."
        confirmDisabled={!nameMatches}
      >
        <label htmlFor={`confirm-delete-${clinicId}`} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Type <span className="font-semibold text-slate-900 dark:text-white">{clinicName}</span> to confirm
        </label>
        <input
          id={`confirm-delete-${clinicId}`}
          type="text"
          value={typedName}
          onChange={(e) => setTypedName(e.target.value)}
          disabled={isPending}
          autoComplete="off"
          spellCheck={false}
          className="mt-1.5 block w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus-visible:border-rose-500 focus-visible:ring-4 focus-visible:ring-rose-500/20"
        />
      </ConfirmDialog>
    </>
  );
}
