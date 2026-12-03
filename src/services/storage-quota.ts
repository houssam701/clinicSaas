import { NextResponse } from "next/server";
import { ClinicRepository } from "../repository/clinic-repository";
import { StorageRepository } from "../repository/storage-repository";
import { fitsInLimit, formatBytes, mbToBytes } from "../lib/storage-size";
import { SUPPORT_EMAIL } from "../config/support";

/**
 * The clinic's storage limit (set by the SuperAdmin; null = no limit). An
 * upload that would take the clinic over it is refused: checked with the
 * declared size when the upload starts, and again with the real size in the
 * bucket when it is saved. Files already stored are never touched.
 *
 * Returns null when the file fits, or the 422 response to send.
 */
export async function storageRoomError(
  clinicId: string,
  addBytes: number,
  /** The form field the message belongs to (the save step reports file problems on storage_key) */
  field: "file" | "storage_key" = "file"
): Promise<NextResponse | null> {
  const clinic = await ClinicRepository.findById(clinicId);
  const limitMb = clinic?.storage_limit_mb ?? null;
  if (limitMb === null) return null;

  const { used_bytes } = await StorageRepository.usageOf(clinicId);
  if (fitsInLimit({ usedBytes: used_bytes, limitMb }, addBytes)) return null;

  const left = Math.max(0, mbToBytes(limitMb) - used_bytes);
  const message =
    `Your clinic has used ${formatBytes(used_bytes)} of its ${formatBytes(mbToBytes(limitMb))} storage` +
    (left > 0 ? ` (${formatBytes(left)} left), so this ${formatBytes(addBytes)} file does not fit.` : ", so no more files can be added.") +
    ` Delete files you no longer need, or contact BienSync at ${SUPPORT_EMAIL} to raise the limit.`;
  return NextResponse.json(
    { error: message, code: "STORAGE_LIMIT", details: { fieldErrors: { [field]: [message] } } },
    { status: 422 }
  );
}
