import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { NextRequest } from "next/server";

// Every module route goes through authenticateForModule: only the SuperAdmin
// skips the permission check, Admins are checked like Staff. The routes run for
// real; login and the tables are mocks.
vi.mock("../../src/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("../../src/repository/permission-repository", () => ({
  PermissionRepository: { findByUserAndModule: vi.fn() },
}));
vi.mock("../../src/repository/patient-repository", () => ({
  PatientRepository: { findPage: vi.fn(), findById: vi.fn() },
}));
vi.mock("../../src/repository/appointment-repository", () => ({
  AppointmentRepository: { findPage: vi.fn() },
}));
vi.mock("../../src/repository/invoice-repository", () => ({
  InvoiceRepository: { findPage: vi.fn() },
  PaymentRepository: {},
}));

import { auth } from "../../src/lib/auth";
import { PermissionRepository } from "../../src/repository/permission-repository";
import { PatientRepository } from "../../src/repository/patient-repository";
import { AppointmentRepository } from "../../src/repository/appointment-repository";
import { InvoiceRepository } from "../../src/repository/invoice-repository";
import type { PermissionAction, PermissionModule } from "../../src/config/permissions";
import { GET as listPatients } from "../../src/app/api/patients/route";
import { GET as getPatient } from "../../src/app/api/patients/[id]/route";
import { GET as listAppointments } from "../../src/app/api/appointments/route";
import { GET as listInvoices } from "../../src/app/api/invoices/route";
import { UserRole } from "../../src/types/users";

const CLINIC_A = "11111111-1111-4111-8111-111111111111";
const CLINIC_B = "22222222-2222-4222-8222-222222222222";
const PATIENT_ID = "33333333-3333-4333-8333-333333333333";

const SUPER_ADMIN = { id: "super-admin", role: UserRole.SuperAdmin, clinic_id: null };
const ADMIN_A     = { id: "admin-a",     role: UserRole.Admin,      clinic_id: CLINIC_A };
const STAFF_A     = { id: "staff-a",     role: UserRole.Staff,      clinic_id: CLINIC_A };

function signInAs(caller: { id: string; role: UserRole; clinic_id: string | null }) {
  (auth as unknown as Mock).mockResolvedValue({ user: caller });
}

/** The signed-in user holds these actions on this module; no other rows. */
function grant(module: PermissionModule, actions: PermissionAction[]) {
  vi.mocked(PermissionRepository.findByUserAndModule).mockImplementation((async (_id: string, m: string) =>
    m === module ? Object.fromEntries(actions.map((a) => [a, true])) : null) as never);
}

const get = (path: string) => new NextRequest(`http://localhost${path}`);

beforeEach(() => {
  vi.resetAllMocks();
  const emptyPage = { data: [], total: 0 };
  vi.mocked(PatientRepository.findPage).mockResolvedValue(emptyPage as never);
  vi.mocked(AppointmentRepository.findPage).mockResolvedValue(emptyPage as never);
  vi.mocked(InvoiceRepository.findPage).mockResolvedValue(emptyPage as never);
});

const MODULE_ROUTES: { module: PermissionModule; path: string; list: (req: NextRequest) => Promise<Response> }[] = [
  { module: "Patients",     path: "/api/patients",     list: listPatients },
  { module: "Appointments", path: "/api/appointments", list: listAppointments },
  // One patient's invoices: the clinic-wide list is a report (see below)
  { module: "Finances",     path: `/api/invoices?patient_id=${PATIENT_ID}`, list: listInvoices },
];

describe.each(MODULE_ROUTES)("GET $path ($module)", ({ module, path, list }) => {
  it("refuses Staff without view permission (403)", async () => {
    signInAs(STAFF_A);
    grant(module, []);
    expect((await list(get(path))).status).toBe(403);
  });

  it("refuses an Admin without a permission row (403)", async () => {
    signInAs(ADMIN_A);
    grant("Staff", ["can_view"]); // some other module only
    expect((await list(get(path))).status).toBe(403);
  });

  it("lets an Admin with view permission in (200)", async () => {
    signInAs(ADMIN_A);
    grant(module, ["can_view"]);
    expect((await list(get(path))).status).toBe(200);
  });

  it("lets Staff with view permission in (200)", async () => {
    signInAs(STAFF_A);
    grant(module, ["can_view"]);
    expect((await list(get(path))).status).toBe(200);
  });

  it("lets the SuperAdmin in without any permission rows (200)", async () => {
    signInAs(SUPER_ADMIN);
    grant("Staff", []);
    expect((await list(get(path))).status).toBe(200);
    expect(PermissionRepository.findByUserAndModule).not.toHaveBeenCalled();
  });
});

describe("GET /api/invoices without a patient (a report)", () => {
  it("refuses Staff with Finances view but no Reports view (403)", async () => {
    signInAs(STAFF_A);
    grant("Finances", ["can_view"]);
    expect((await listInvoices(get("/api/invoices"))).status).toBe(403);
  });
});

describe("GET /api/patients/[id] across clinics", () => {
  const context = { params: Promise.resolve({ id: PATIENT_ID }) };

  it("refuses Staff of clinic A a patient of clinic B, even with view permission (403)", async () => {
    signInAs(STAFF_A);
    grant("Patients", ["can_view"]);
    vi.mocked(PatientRepository.findById).mockResolvedValue({ id: PATIENT_ID, clinic_id: CLINIC_B } as never);
    expect((await getPatient(get(`/api/patients/${PATIENT_ID}`), context)).status).toBe(403);
  });

  it("gives Staff of clinic A a patient of their own clinic (200)", async () => {
    signInAs(STAFF_A);
    grant("Patients", ["can_view"]);
    vi.mocked(PatientRepository.findById).mockResolvedValue({ id: PATIENT_ID, clinic_id: CLINIC_A } as never);
    expect((await getPatient(get(`/api/patients/${PATIENT_ID}`), context)).status).toBe(200);
  });
});

describe("Staff lists stay inside their clinic", () => {
  it("ignores ?clinic_id= of another clinic and lists their own clinic's patients", async () => {
    signInAs(STAFF_A);
    grant("Patients", ["can_view"]);
    await listPatients(get(`/api/patients?clinic_id=${CLINIC_B}`));
    expect(PatientRepository.findPage).toHaveBeenCalledWith(expect.objectContaining({ clinic_id: CLINIC_A }));
  });
});
