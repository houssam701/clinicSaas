/**
 * File storage sizes and limits (pure). A clinic's limit is stored in MB
 * (Clinic.storage_limit_mb, null = no limit) and shown in GB.
 */

const MB = 1024 * 1024;

/** Share of the limit from which a clinic is shown as "almost full". */
export const STORAGE_WARNING_RATIO = 0.8;

export const mbToBytes = (mb: number) => mb * MB;

/** "0 B", "850 KB", "12.4 MB", "1.25 GB" */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${Number(value.toFixed(digits))} ${units[unit]}`;
}

/** A limit in MB as GB for a form field ("5", "0.5", "0.001" for 1 MB), or "" for no limit. Saving it back gives the same MB. */
export const limitMbToGb = (mb: number | null) => (mb === null ? "" : String(Number((mb / 1024).toFixed(3))));

export interface StorageUse {
  usedBytes: number;
  limitMb: number | null;
}

/** Used share of the limit (0–1+), or null with no limit. */
export const usedRatio = ({ usedBytes, limitMb }: StorageUse) => (limitMb === null ? null : limitMb === 0 ? 1 : usedBytes / mbToBytes(limitMb));

/** "ok" | "almost_full" (≥ 80%) | "full" (at or over the limit) | "unlimited" */
export function storageState(use: StorageUse): "ok" | "almost_full" | "full" | "unlimited" {
  const ratio = usedRatio(use);
  if (ratio === null) return "unlimited";
  if (ratio >= 1) return "full";
  return ratio >= STORAGE_WARNING_RATIO ? "almost_full" : "ok";
}

/** Whether `addBytes` more still fits under the limit. */
export const fitsInLimit = (use: StorageUse, addBytes: number) =>
  use.limitMb === null || use.usedBytes + addBytes <= mbToBytes(use.limitMb);
