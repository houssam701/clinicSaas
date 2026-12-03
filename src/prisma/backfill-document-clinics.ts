import "dotenv/config";
import { db, connectDatabase } from "./db";

/**
 * One-off: documents now record their clinic (PatientDocument.clinic_id), so
 * each clinic's storage use is one query. This fills it in for documents
 * saved before, from their patient. Safe to run again: only rows still
 * missing a clinic are touched.
 *
 *   npx tsx src/prisma/backfill-document-clinics.ts
 */
async function main() {
  await connectDatabase();

  const missing = await db.orm.public.PatientDocument
    .select("id", "patient_id")
    .where((d) => d.clinic_id.isNull())
    .all();
  if (missing.length === 0) {
    console.log("Nothing to do: every document has its clinic.");
    return;
  }

  // One lookup per patient, not per document
  const patientIds = [...new Set(missing.map((d) => d.patient_id))];
  const patients = await db.orm.public.Patient.select("id", "clinic_id").where((p) => p.id.in(patientIds)).all();
  const clinicOf = new Map(patients.map((p) => [p.id, p.clinic_id]));

  let updated = 0;
  for (const patientId of patientIds) {
    const clinicId = clinicOf.get(patientId);
    if (!clinicId) continue;
    updated += await db.orm.public.PatientDocument
      .where({ patient_id: patientId })
      .where((d) => d.clinic_id.isNull())
      .updateAndCount({ clinic_id: clinicId });
  }

  console.log(`Done: ${updated} of ${missing.length} document(s) now record their clinic.`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
