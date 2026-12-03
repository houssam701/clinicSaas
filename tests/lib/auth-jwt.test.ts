import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/repository/user-repository", () => ({
  UserRepository: { findSessionState: vi.fn(), findByEmail: vi.fn() },
}));

import { authConfig, passwordStamp } from "../../src/lib/auth";
import { UserRepository } from "../../src/repository/user-repository";
import { UserRole } from "../../src/types/users";

const CLINIC_A = "11111111-1111-4111-8111-111111111111";
const HASH = "stored-password-hash";

// Auth.js calls the jwt callback with more fields; only token and user matter here.
const jwt = (args: { token: Record<string, unknown>; user?: Record<string, unknown> }) =>
  authConfig.callbacks!.jwt!(args as never);

/** A token issued at sign-in for Admin A, with the stamp of HASH. */
const adminToken = () => ({ id: "admin-a", role: UserRole.Admin, clinic_id: CLINIC_A, password_stamp: passwordStamp(HASH) });

/** The user row as the database has it now. */
const stored = (over: Record<string, unknown> = {}) => ({
  id: "admin-a", role: UserRole.Admin, clinic_id: CLINIC_A,
  first_name: "amira", last_name: "haddad", email: "amira@example.com", password_hash: HASH,
  ...over,
});

beforeEach(() => vi.resetAllMocks());

describe("auth jwt callback", () => {
  it("stores id, role, clinic and the password stamp at sign-in without a database call", async () => {
    const token = await jwt({
      token: {},
      user:  { id: "admin-a", role: UserRole.Admin, clinic_id: CLINIC_A, password_stamp: "stamp" },
    });
    expect(token).toMatchObject({ id: "admin-a", role: UserRole.Admin, clinic_id: CLINIC_A, password_stamp: "stamp" });
    expect(UserRepository.findSessionState).not.toHaveBeenCalled();
  });

  it("picks up a demotion on the next request", async () => {
    vi.mocked(UserRepository.findSessionState).mockResolvedValue(stored({ role: UserRole.Staff }) as never);
    expect(await jwt({ token: adminToken() })).toMatchObject({ role: UserRole.Staff, clinic_id: CLINIC_A });
  });

  it("ends the session of a deleted user", async () => {
    vi.mocked(UserRepository.findSessionState).mockResolvedValue(null);
    expect(await jwt({ token: adminToken() })).toBeNull();
  });

  it("ends the session after a password change", async () => {
    vi.mocked(UserRepository.findSessionState).mockResolvedValue(stored({ password_hash: "a-new-hash" }) as never);
    expect(await jwt({ token: adminToken() })).toBeNull();
  });

  it("keeps the session while the database is unreachable", async () => {
    vi.mocked(UserRepository.findSessionState).mockRejectedValue(new Error("connection refused"));
    expect(await jwt({ token: adminToken() })).toMatchObject({ id: "admin-a", role: UserRole.Admin });
  });

  it("ends a session whose token has no user id", async () => {
    expect(await jwt({ token: { role: UserRole.Admin } })).toBeNull();
    expect(UserRepository.findSessionState).not.toHaveBeenCalled();
  });
});
