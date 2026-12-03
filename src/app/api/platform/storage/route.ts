import { NextRequest, NextResponse } from "next/server";
import { authenticate } from "@/services";
import { ClinicRepository } from "@/repository/clinic-repository";
import { StorageRepository } from "@/repository/storage-repository";
import { storageState } from "@/lib/storage-size";
import { PlatformStorageQuerySchema, type ClinicStorageRow, type PlatformStorageResponse } from "@/types/storage";
import { ClinicType } from "@/types/clinics";
import { UserRole } from "@/types/users";

/**
 * GET /api/platform/storage
 *
 * How much of the file bucket each clinic uses (its uploaded documents),
 * against its limit, plus totals for the whole platform. Computed from the
 * saved documents' sizes, not by listing the bucket.
 *
 * Auth:          Required
 * Authorization: SuperAdmin only
 *
 * Query Params:  search? (clinic name), page?, limit?
 *
 * Responses:
 *   200  PlatformStorageResponse { totals, clinics, total, page, limit }
 *   400  Invalid query
 *   401  Unauthorized
 *   403  Forbidden
 */
export async function GET(request: NextRequest) {
  const { error } = await authenticate([UserRole.SuperAdmin]);
  if (error) return error;

  const sp = request.nextUrl.searchParams;
  const parsed = PlatformStorageQuerySchema.safeParse({
    search: sp.get("search") ?? undefined,
    page: sp.get("page") ?? undefined,
    limit: sp.get("limit") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query parameters", details: parsed.error.flatten() }, { status: 400 });
  }

  const [page, all, limits] = await Promise.all([
    ClinicRepository.findPage(parsed.data),
    StorageRepository.usageOfAll(),
    ClinicRepository.storageLimits(),
  ]);
  const usage = new Map(all.map((u) => [u.clinic_id, u]));

  const clinics: ClinicStorageRow[] = page.data.map((c) => {
    const use = usage.get(c.id);
    const used_bytes = use?.used_bytes ?? 0;
    return {
      id: c.id,
      name: c.name,
      clinic_type: c.clinic_type as ClinicType,
      used_bytes,
      files: use?.files ?? 0,
      limit_mb: c.storage_limit_mb,
      state: storageState({ usedBytes: used_bytes, limitMb: c.storage_limit_mb }),
    };
  });

  // Totals over every clinic (one grouped query + each clinic's limit)
  const states = limits.map((l) => storageState({ usedBytes: usage.get(l.id)?.used_bytes ?? 0, limitMb: l.storage_limit_mb }));
  const body: PlatformStorageResponse = {
    totals: {
      used_bytes: all.reduce((n, u) => n + u.used_bytes, 0),
      files: all.reduce((n, u) => n + u.files, 0),
      clinics_almost_full: states.filter((s) => s === "almost_full").length,
      clinics_full: states.filter((s) => s === "full").length,
      clinics_without_limit: states.filter((s) => s === "unlimited").length,
    },
    clinics,
    total: page.total,
    page: parsed.data.page,
    limit: parsed.data.limit,
  };
  return NextResponse.json(body, { status: 200, headers: { "Cache-Control": "no-store" } });
}
