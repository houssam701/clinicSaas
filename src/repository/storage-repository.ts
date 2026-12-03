import { db } from "../prisma/db";

export interface ClinicStorageUse {
  clinic_id: string;
  used_bytes: number;
  files: number;
}

/**
 * How much of the file bucket each clinic uses: the sum of its uploaded
 * documents' sizes (PatientDocument.size_bytes, measured in the bucket when
 * the file was saved). Links to files hosted elsewhere count for nothing.
 * Documents of soft-deleted patients still count: their files are still stored.
 */
export class StorageRepository {
  /** One clinic's use (for the upload limit). */
  static async usageOf(clinicId: string): Promise<ClinicStorageUse> {
    const agg = await db.orm.public.PatientDocument
      .where({ clinic_id: clinicId })
      .where((d) => d.storage_key.isNotNull())
      .aggregate((a) => ({ used: a.sum("size_bytes"), files: a.count() }));
    return { clinic_id: clinicId, used_bytes: Number(agg.used ?? 0), files: agg.files };
  }

  /** Use of several clinics in one grouped query (clinics with no files are left out). */
  static async usageOfClinics(clinicIds: string[]): Promise<Map<string, ClinicStorageUse>> {
    if (clinicIds.length === 0) return new Map();
    const rows = await db.orm.public.PatientDocument
      .where((d) => d.clinic_id.in(clinicIds))
      .where((d) => d.storage_key.isNotNull())
      .groupBy("clinic_id")
      .aggregate((a) => ({ used: a.sum("size_bytes"), files: a.count() }));
    return new Map(
      rows.map((r) => [r.clinic_id as string, { clinic_id: r.clinic_id as string, used_bytes: Number(r.used ?? 0), files: r.files }])
    );
  }

  /** Every clinic's use, for the platform totals and the "almost full" list. */
  static async usageOfAll(): Promise<ClinicStorageUse[]> {
    const rows = await db.orm.public.PatientDocument
      .where((d) => d.storage_key.isNotNull())
      .where((d) => d.clinic_id.isNotNull())
      .groupBy("clinic_id")
      .aggregate((a) => ({ used: a.sum("size_bytes"), files: a.count() }));
    return rows.map((r) => ({ clinic_id: r.clinic_id as string, used_bytes: Number(r.used ?? 0), files: r.files }));
  }
}
