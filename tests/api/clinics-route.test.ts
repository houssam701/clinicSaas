import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { NextRequest } from "next/server";

vi.mock("../../src/lib/auth", () => ({ auth: vi.fn() }));
// The activity log writes to the database; tests only check the response
vi.mock("../../src/services/activity", async (original) => ({
  ...(await original<typeof import("../../src/services/activity")>()),
  recordActivity: vi.fn(),
}));
// Deleting a clinic also deletes its stored files; no bucket in tests
vi.mock("../../src/services/storage", () => ({ deleteStoredFoldersQuietly: vi.fn().mockResolvedValue(0) }));
vi.mock("../../src/repository/clinic-repository", () => ({
  ClinicRepository: {
    findById:            vi.fn(),
    findByName:          vi.fn(),
    createClinic:        vi.fn(),
    updateClinic:        vi.fn(),
    deleteClinic:        vi.fn(),
    countActivePatients: vi.fn(),
  },
}));

import { auth } from "../../src/lib/auth";
import { ClinicRepository } from "../../src/repository/clinic-repository";
import { POST } from "../../src/app/api/clinics/route";
import { PATCH, DELETE } from "../../src/app/api/clinics/[id]/route";
import { UserRole } from "../../src/types/users";

const CLINIC_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ID  = "22222222-2222-4222-8222-222222222222";
const SUPER_ADMIN = { id: "super-admin", role: UserRole.SuperAdmin, clinic_id: null };

const uniqueViolation = () => Object.assign(new Error("duplicate key"), { sqlState: "23505" });
const context = { params: Promise.resolve({ id: CLINIC_ID }) };
const request = (method: string, body?: unknown) =>
  new NextRequest("http://localhost/api/clinics", { method, ...(body !== undefined && { body: JSON.stringify(body) }) });

beforeEach(() => {
  vi.resetAllMocks();
  (auth as unknown as Mock).mockResolvedValue({ user: SUPER_ADMIN });
  vi.mocked(ClinicRepository.findById).mockResolvedValue({ id: CLINIC_ID, name: "Smile Dental" } as never);
});

describe("clinic names are unique", () => {
  const body = { name: "Smile Dental", clinic_type: "Dentistry" };

  it("returns 409 when the name is taken", async () => {
    vi.mocked(ClinicRepository.findByName).mockResolvedValue({ id: OTHER_ID } as never);
    const res = await POST(request("POST", body));
    expect(res.status).toBe(409);
    expect(ClinicRepository.createClinic).not.toHaveBeenCalled();
  });

  it("returns 409, not 500, when a second request creates the same name at once", async () => {
    vi.mocked(ClinicRepository.findByName).mockResolvedValue(null);
    vi.mocked(ClinicRepository.createClinic).mockRejectedValue(uniqueViolation());
    const res = await POST(request("POST", body));
    expect(res.status).toBe(409);
    expect((await res.json()).details.fieldErrors.name).toBeDefined();
  });

  it("returns 409, not 500, when a rename races another clinic to the same name", async () => {
    vi.mocked(ClinicRepository.findByName).mockResolvedValue(null);
    vi.mocked(ClinicRepository.updateClinic).mockRejectedValue(uniqueViolation());
    const res = await PATCH(request("PATCH", { name: "Bright Smiles" }), context);
    expect(res.status).toBe(409);
  });

  it("lets a clinic keep its own name", async () => {
    vi.mocked(ClinicRepository.findByName).mockResolvedValue({ id: CLINIC_ID } as never);
    vi.mocked(ClinicRepository.updateClinic).mockResolvedValue({ id: CLINIC_ID } as never);
    const res = await PATCH(request("PATCH", { name: "smile dental" }), context);
    expect(res.status).toBe(200);
  });
});

describe("DELETE /api/clinics/[id]", () => {
  it("refuses while the clinic still has patients (409) and deletes nothing", async () => {
    vi.mocked(ClinicRepository.countActivePatients).mockResolvedValue(3);
    const res = await DELETE(request("DELETE"), context);
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/still has 3 patients/);
    expect(ClinicRepository.deleteClinic).not.toHaveBeenCalled();
  });

  it("deletes a clinic with no patients (204)", async () => {
    vi.mocked(ClinicRepository.countActivePatients).mockResolvedValue(0);
    const res = await DELETE(request("DELETE"), context);
    expect(res.status).toBe(204);
    expect(ClinicRepository.deleteClinic).toHaveBeenCalledWith(CLINIC_ID);
  });

  it("is SuperAdmin only (403)", async () => {
    (auth as unknown as Mock).mockResolvedValue({ user: { id: "admin", role: UserRole.Admin, clinic_id: CLINIC_ID } });
    const res = await DELETE(request("DELETE"), context);
    expect(res.status).toBe(403);
    expect(ClinicRepository.deleteClinic).not.toHaveBeenCalled();
  });
});
