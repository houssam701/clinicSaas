import "dotenv/config";
import { db, connectDatabase } from "./db";
import { CLINICS_ROOT, PENDING_ROOT } from "../config/documents";
import { getFileStorage } from "../services/storage";
import { formatBytes } from "../lib/storage-size";

/**
 * Finds files in the bucket that nothing in the database points to, and
 * deletes them with --apply:
 *   - files of a clinic that no longer exists (clinics/<id>/ and pending/<id>/),
 *     e.g. deleted before clinic deletion removed its files, or a wiped database
 *   - files in an existing clinic's folder that no document points to
 *     (a document or patient whose file delete failed)
 * Never touched: anything outside clinics/ and pending/, uploads still waiting
 * in an existing clinic's pending/ folder (the bucket rule clears them), and
 * anything changed in the last hour (it may be a save in progress).
 *
 *   npx tsx src/prisma/clean-orphan-files.ts           (report only)
 *   npx tsx src/prisma/clean-orphan-files.ts --apply   (delete them)
 */

const RECENT_MS = 60 * 60 * 1000;

async function main() {
  const apply = process.argv.includes("--apply");
  await connectDatabase();
  const storage = getFileStorage();

  const [clinics, documents, savedFiles, waitingFiles] = await Promise.all([
    db.orm.public.Clinic.select("id").all(),
    db.orm.public.PatientDocument.select("storage_key").where((d) => d.storage_key.isNotNull()).all(),
    storage.list(CLINICS_ROOT),
    storage.list(PENDING_ROOT),
  ]);
  const clinicIds = new Set(clinics.map((c) => c.id));
  const documentKeys = new Set(documents.map((d) => d.storage_key as string));
  const now = Date.now();
  const recent = (f: { lastModified: Date | null }) => !!f.lastModified && now - f.lastModified.getTime() < RECENT_MS;
  const clinicOf = (key: string, root: string) => key.slice(root.length).split("/")[0];

  const deletedClinic = [
    ...savedFiles.filter((f) => !clinicIds.has(clinicOf(f.key, CLINICS_ROOT))),
    ...waitingFiles.filter((f) => !clinicIds.has(clinicOf(f.key, PENDING_ROOT))),
  ].filter((f) => !recent(f));
  const noDocument = savedFiles.filter((f) => clinicIds.has(clinicOf(f.key, CLINICS_ROOT)) && !documentKeys.has(f.key) && !recent(f));
  const orphans = [...deletedClinic, ...noDocument];
  const size = (files: { size: number }[]) => formatBytes(files.reduce((n, f) => n + f.size, 0));

  console.log(`Bucket: ${savedFiles.length} saved file(s), ${waitingFiles.length} waiting upload(s).`);
  console.log(`  Files of clinics that no longer exist: ${deletedClinic.length} (${size(deletedClinic)})`);
  for (const id of new Set(deletedClinic.map((f) => clinicOf(f.key, f.key.startsWith(PENDING_ROOT) ? PENDING_ROOT : CLINICS_ROOT)))) {
    const files = deletedClinic.filter((f) => f.key.includes(`/${id}/`));
    console.log(`    clinic ${id}: ${files.length} file(s), ${size(files)}`);
  }
  console.log(`  Files no document points to (in existing clinics): ${noDocument.length} (${size(noDocument)})`);
  for (const f of noDocument.slice(0, 20)) console.log(`    ${f.key} (${formatBytes(f.size)})`);

  if (orphans.length === 0) {
    console.log("Nothing to clean.");
    return;
  }
  if (!apply) {
    console.log(`Report only. Run again with --apply to delete these ${orphans.length} file(s) (${size(orphans)}).`);
    return;
  }
  await storage.delete(orphans.map((f) => f.key));
  console.log(`Done: deleted ${orphans.length} file(s), ${size(orphans)}.`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
