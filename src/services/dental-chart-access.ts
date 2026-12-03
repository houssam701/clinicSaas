import { NextResponse } from "next/server";
import { authorizePatient } from "./patient-access";
import { ClinicRepository } from "../repository/clinic-repository";
import { ClinicType } from "../types/clinics";
import type { PermissionAction } from "../config/permissions";

/**
 * The checks every /api/patients/[id]/dental-chart/** handler starts with:
 * the patient checks (signed in, `action` on "Patients", the caller's own
 * clinic), plus the clinic being a dentistry clinic (others have no chart).
 */
export async function authorizeDentalChart(patientId: string, action: PermissionAction) {
  const access = await authorizePatient(patientId, action);
  if (access.error) return access;
  const clinic = await ClinicRepository.findById(access.patient.clinic_id);
  if (clinic?.clinic_type !== ClinicType.Dentistry) {
    return { session: null, patient: null, error: NextResponse.json({ error: "Dental charts are for dentistry clinics" }, { status: 404 }) } as const;
  }
  return access;
}
