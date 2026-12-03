import { NextRequest, NextResponse } from "next/server";
import { actorFrom, clinicChanges, recordActivity } from "@/services/activity";
import { auth } from "../../../../lib/auth";
import { ClinicRepository } from "../../../../repository/clinic-repository";
import { isUniqueViolation } from "../../../../lib/db-errors";
import { UserRole } from "../../../../types/users";
import { DeleteClinicSchema, UpdateClinicSchema } from "../../../../types/clinics";
import { clinicStoragePrefixes } from "../../../../config/documents";
import { deleteStoredFoldersQuietly } from "../../../../services/storage";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/clinics/[id]
 *
 * Retrieves details for a specific clinic.
 * Authorized for SuperAdmin only.
 *
 * Responses:
 *   200  { clinic: ClinicModel }
 *   400  Invalid clinic ID format
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Clinic not found
 */
export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  // 1. Auth guard
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Authorization guard: SuperAdmin only
  if (session.user.role !== UserRole.SuperAdmin) {
    return NextResponse.json(
      { error: "Forbidden: SuperAdmin role required" },
      { status: 403 }
    );
  }

  // 3. Validate ID
  const { id } = await context.params;
  const parsedId = DeleteClinicSchema.safeParse({ id });
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Invalid clinic ID format (must be a valid UUID)" },
      { status: 400 }
    );
  }

  // 4. Fetch clinic
  const clinic = await ClinicRepository.findById(id);
  if (!clinic) {
    return NextResponse.json({ error: "Clinic not found" }, { status: 404 });
  }

  return NextResponse.json({ clinic }, { status: 200 });
}

/**
 * PATCH /api/clinics/[id]
 *
 * Updates details for a specific clinic.
 * Authorized for SuperAdmin only.
 *
 * Body:
 *   name?        string
 *   clinic_type? string
 *   timezone?    string (IANA, e.g. "Asia/Beirut")
 *   currency?    string (ISO 4217, e.g. "USD")
 *   trial_ends_at?    YYYY-MM-DD | null (last day of the free trial)
 *   storage_limit_mb? integer | null (upload limit in MB; null = no limit)
 *
 * Responses:
 *   200  { message: "Clinic updated successfully", clinic: ClinicModel }
 *   400  Validation error
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Clinic not found
 *   409  Another clinic already has this name
 */
export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  // 1. Auth guard
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Authorization guard: SuperAdmin only
  if (session.user.role !== UserRole.SuperAdmin) {
    return NextResponse.json(
      { error: "Forbidden: SuperAdmin role required" },
      { status: 403 }
    );
  }

  // 3. Validate ID
  const { id } = await context.params;
  const parsedId = DeleteClinicSchema.safeParse({ id });
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Invalid clinic ID format (must be a valid UUID)" },
      { status: 400 }
    );
  }

  // 4. Parse and validate body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = UpdateClinicSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // 5. Ensure clinic exists
  const existingClinic = await ClinicRepository.findById(id);
  if (!existingClinic) {
    return NextResponse.json({ error: "Clinic not found" }, { status: 404 });
  }

  // 6. Clinic names are unique, ignoring case
  if (parsed.data.name) {
    const sameName = await ClinicRepository.findByName(parsed.data.name);
    if (sameName && sameName.id !== id) return nameTaken();
  }

  // 7. Update clinic (the unique index catches a name taken since the check above)
  let updatedClinic;
  try {
    updatedClinic = await ClinicRepository.updateClinic(id, {
      name: parsed.data.name,
      clinic_type: parsed.data.clinic_type,
      timezone: parsed.data.timezone,
      currency: parsed.data.currency,
      trial_ends_at: parsed.data.trial_ends_at,
      storage_limit_mb: parsed.data.storage_limit_mb,
    });
  } catch (error) {
    if (isUniqueViolation(error)) return nameTaken();
    throw error;
  }
  const changes = updatedClinic ? clinicChanges(existingClinic, updatedClinic) : [];
  if (changes.length > 0) {
    await recordActivity(actorFrom(session), {
      clinicId: id,
      action: "clinic.updated",
      target: { type: "clinic", id },
      summary: `Changed clinic “${existingClinic.name}” (from the platform): ${changes.join(", ")}`,
    });
  }

  return NextResponse.json(
    { message: "Clinic updated successfully", clinic: updatedClinic },
    { status: 200 }
  );
}

/** 409 for a name another clinic already uses (case-insensitive). */
function nameTaken() {
  return NextResponse.json(
    {
      error: "A clinic with this name already exists.",
      details: { fieldErrors: { name: ["A clinic with this name already exists."] } },
    },
    { status: 409 }
  );
}


/**
 * DELETE /api/clinics/[id]
 *
 * Deletes a clinic and cleanly cascades through its multi-tenant records in a transaction.
 * Authorized for SuperAdmin only.
 *
 * Responses:
 *   204  No Content (clinic deleted, then its stored files: folders clinics/{id}/ and pending/{id}/)
 *   400  Invalid clinic ID format
 *   401  Unauthorized
 *   403  Forbidden
 *   404  Clinic not found
 */
export async function DELETE(
  _request: NextRequest,
  context: RouteContext
) {
  // 1. Auth guard
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Authorization guard: SuperAdmin only
  if (session.user.role !== UserRole.SuperAdmin) {
    return NextResponse.json(
      { error: "Forbidden: SuperAdmin role required" },
      { status: 403 }
    );
  }

  // 3. Validate ID
  const { id } = await context.params;
  const parsedId = DeleteClinicSchema.safeParse({ id });
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Invalid clinic ID format (must be a valid UUID)" },
      { status: 400 }
    );
  }

  // 4. Ensure clinic exists
  const existingClinic = await ClinicRepository.findById(id);
  if (!existingClinic) {
    return NextResponse.json({ error: "Clinic not found" }, { status: 404 });
  }

  // 5. Deleting a clinic erases its patients, medical records, invoices and payments
  //    for good: refuse while it still has patients
  const patients = await ClinicRepository.countActivePatients(id);
  if (patients > 0) {
    return NextResponse.json(
      {
        error: `This clinic still has ${patients} patient${patients === 1 ? "" : "s"}. Deleting it would erase their records for good, so remove or move them first.`,
      },
      { status: 409 }
    );
  }

  // 6. Delete clinic transactionally, then its files: both of its folders in the
  //    bucket, whatever is in them (also files left by an earlier failed delete).
  //    A storage failure is logged; the files stay for the cleanup script.
  await ClinicRepository.deleteClinic(id);
  const filesDeleted = await deleteStoredFoldersQuietly(clinicStoragePrefixes(id), `clinic ${id} deleted`);
  await recordActivity(actorFrom(session), {
    clinicId: null,
    action: "clinic.deleted",
    target: { type: "clinic", id },
    summary: `Deleted clinic “${existingClinic.name}” and everything in it (${filesDeleted} stored file${filesDeleted === 1 ? "" : "s"} removed)`,
  });

  return new NextResponse(null, { status: 204 });
}
