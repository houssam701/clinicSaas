import { db } from "../prisma/db";
import { pageOffset, type PaginatedResult } from "../types/pagination";
import type { DentalChartData, DentalChartVersionSummary, DentalChartVersionView, DentalChartView } from "../types/dental-chart";

type JsonValue = Parameters<typeof db.orm.public.DentalChart.create>[0]["data"];

const CHART_FIELDS = ["id", "data", "format", "updated_at", "updated_by_name"] as const;

export type SaveChartResult =
  | { ok: true; chart: DentalChartView; created: boolean }
  | { ok: false; conflict: { updated_at: string | null; updated_by_name: string | null } };

/** Dental charts (one per patient) and their history of saves. */
export class DentalChartRepository {
  static async findByPatient(patientId: string): Promise<DentalChartView | null> {
    const chart = await db.orm.public.DentalChart.select(...CHART_FIELDS).first({ patient_id: patientId });
    return (chart as DentalChartView | null) ?? null;
  }

  /**
   * Saves the chart and adds a history snapshot, in one transaction. Refused
   * when the chart changed since the user opened it (`expectedUpdatedAt`):
   * the update only applies if `updated_at` still matches, so two people
   * saving at once can never overwrite each other silently.
   */
  static async save(input: {
    clinicId: string;
    patientId: string;
    data: DentalChartData;
    format: string;
    appointmentId: string | null;
    actor: { id: string | null; name: string };
    expectedUpdatedAt: string | null;
  }): Promise<SaveChartResult> {
    const data = input.data as unknown as JsonValue;
    try {
      return await db.transaction(async (tx) => {
        const current = await tx.orm.public.DentalChart.select("id", "updated_at", "updated_by_name").first({ patient_id: input.patientId });
        const conflict = () => ({
          ok: false as const,
          conflict: { updated_at: current?.updated_at ?? null, updated_by_name: current?.updated_by_name ?? null },
        });

        let chartId: string;
        let created = false;
        if (!current) {
          if (input.expectedUpdatedAt !== null) return conflict();
          const row = await tx.orm.public.DentalChart.select("id").create({
            clinic_id: input.clinicId,
            patient_id: input.patientId,
            data,
            format: input.format,
            updated_by_id: input.actor.id,
            updated_by_name: input.actor.name,
          });
          chartId = row.id;
          created = true;
        } else {
          if (input.expectedUpdatedAt === null || Date.parse(input.expectedUpdatedAt) !== Date.parse(current.updated_at)) return conflict();
          const changed = await tx.orm.public.DentalChart
            .where({ id: current.id })
            .where((c) => c.updated_at.eq(current.updated_at))
            .updateAndCount({
              data,
              format: input.format,
              updated_by_id: input.actor.id,
              updated_by_name: input.actor.name,
              // Set explicitly: the conflict check relies on it changing at every save
              updated_at: new Date().toISOString(),
            });
          if (changed !== 1) return conflict();
          chartId = current.id;
        }

        await tx.orm.public.DentalChartVersion.create({
          chart_id: chartId,
          clinic_id: input.clinicId,
          data,
          format: input.format,
          appointment_id: input.appointmentId,
          saved_by_id: input.actor.id,
          saved_by_name: input.actor.name,
        });
        const chart = await tx.orm.public.DentalChart.select(...CHART_FIELDS).first({ id: chartId });
        return { ok: true as const, chart: chart as unknown as DentalChartView, created };
      });
    } catch (error) {
      // Two first saves at the same moment: the unique patient_id lets only one create the chart
      if (/unique|duplicate/i.test(String((error as Error)?.message))) {
        const now = await DentalChartRepository.findByPatient(input.patientId);
        return { ok: false, conflict: { updated_at: now?.updated_at ?? null, updated_by_name: now?.updated_by_name ?? null } };
      }
      throw error;
    }
  }

  /** The chart's saves, newest first, one page at a time. */
  static async versionsPage(chartId: string, page: number, limit: number): Promise<PaginatedResult<DentalChartVersionSummary>> {
    const query = db.orm.public.DentalChartVersion.select("id", "created_at", "saved_by_name", "appointment_id").where({ chart_id: chartId });
    const [data, agg] = await Promise.all([
      query.orderBy((v) => v.created_at.desc()).limit(limit).offset(pageOffset({ page, limit })).all(),
      query.aggregate((a) => ({ count: a.count() })),
    ]);
    return { data, total: agg.count };
  }

  static async findVersion(chartId: string, versionId: string): Promise<DentalChartVersionView | null> {
    const v = await db.orm.public.DentalChartVersion
      .select("id", "created_at", "saved_by_name", "appointment_id", "data", "format")
      .where({ chart_id: chartId })
      .first({ id: versionId });
    return (v as unknown as DentalChartVersionView | null) ?? null;
  }
}
