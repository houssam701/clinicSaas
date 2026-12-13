import { z } from "../lib/zod";
import { capitalizeName } from "../lib/person-name";
import type { FieldOutputTypes } from "../prisma/generated/contract";
import { PaginationQuerySchema } from "./pagination";

// ─── Enum ─────────────────────────────────────────────────────────────────────
// String enum so values match what Prisma 8 stores/returns ('SuperAdmin' etc.)
export enum UserRole {
  SuperAdmin = "SuperAdmin",
  Admin      = "Admin",
  Staff      = "Staff",
}

// ─── DB Model — derived directly from Prisma 8 generated contract ─────────────
// This guarantees the types always match what the ORM actually returns.
// FieldOutputTypes['public']['User'] is the exact shape Prisma 8 emits on reads.
export type UsersModel = FieldOutputTypes["public"]["User"];

// ─── Safe public shape (password_hash is never sent to the client) ─────────────
export type PublicUser = Omit<UsersModel, "password_hash">;

/**
 * A row of an Admin's team list: can_manage is false for an Admin the caller
 * did not add (directly or through someone they added), so the page hides
 * Edit, Access and Remove for them (the API refuses those anyway).
 */
export type TeamMember = PublicUser & { can_manage: boolean };

// ─── Zod Schemas (used inside route.ts files only) ────────────────────────────

// Account emails are trimmed and lowercased on the way in (see src/lib/email-address.ts)
const AccountEmail = z.string().trim().toLowerCase();

export const LoginSchema = z.object({
  email:    AccountEmail
              .min(1, "Email is required.")
              .email("Enter a valid email address."),
  password: z.string()
              .min(1, "Password is required.")
              .min(8, "Password must be at least 8 characters."),
});

/** A first or last name, saved capitalized ("jean-pierre" → "Jean-Pierre"). */
const PersonName = z.string().trim().min(1).transform(capitalizeName);

// Base shape without refinements — Zod 4 cannot .omit() a refined schema.
const CreateUserBaseSchema = z.object({
  email:      AccountEmail.email(),
  password:   z.string().min(8),
  first_name: PersonName,
  last_name:  PersonName,
  role:       z.nativeEnum(UserRole),
  clinic_id:  z.string().uuid().optional(),
});

// Mirrors the contract: clinic_id is null for SuperAdmin and required for Admin/Staff.
export const CreateUserSchema = CreateUserBaseSchema.superRefine((data, ctx) => {
  if (data.role === UserRole.SuperAdmin && data.clinic_id) {
    ctx.addIssue({
      code: "custom",
      path: ["clinic_id"],
      message: "A SuperAdmin cannot belong to a clinic.",
    });
  }
  if (data.role !== UserRole.SuperAdmin && !data.clinic_id) {
    ctx.addIssue({
      code: "custom",
      path: ["clinic_id"],
      message: "Admin and Staff users must be assigned to a clinic.",
    });
  }
});

// An Admin creates Staff or Admins for their own clinic only.
// SuperAdmin is never allowed, and clinic_id is omitted because the client cannot specify it;
// it is always injected securely from the calling Admin's verified session.
// Whether the Admin may create that role is a permission check in the route.
export const CreateTeamMemberSchema = CreateUserBaseSchema.omit({ clinic_id: true }).extend({
  role: z.enum([UserRole.Admin, UserRole.Staff], { message: "Role must be Admin or Staff." }),
});

// ─── Change Own Password Schema ───────────────────────────────────────────────
// POST /api/auth/password: the signed-in user changes their own password.
export const ChangePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password."),
    new_password: z.string().min(8, "Use at least 8 characters.").max(200, "Use at most 200 characters."),
  })
  .refine((d) => d.new_password !== d.current_password, {
    message: "Choose a password different from your current one.",
    path: ["new_password"],
  });

export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

// ─── Forgot / reset password ──────────────────────────────────────────────────
// POST /api/auth/password-reset: ask for a link (the answer never says whether the email exists)
export const RequestPasswordResetSchema = z.object({
  email: AccountEmail.min(1, "Enter your email address.").email("Enter a valid email address."),
});

// POST /api/auth/password-reset/confirm: the token from the link and the new password
export const ResetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  new_password: z.string().min(8, "Use at least 8 characters.").max(200, "Use at most 200 characters."),
});

// ─── Update User Schema ────────────────────────────────────────────────────────
export const UpdateUserSchema = z.object({
  email:      AccountEmail.email().optional(),
  password:   z.string().min(8).optional(),
  first_name: PersonName.optional(),
  last_name:  PersonName.optional(),
  role:       z.nativeEnum(UserRole).optional(),
  clinic_id:  z.string().uuid().nullable().optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: "Change at least one field before saving." }
);

// ─── Query Schema for listing users ───────────────────────────────────────────
// Pagination (page, limit) comes from the shared schema
export const ListUsersQuerySchema = PaginationQuerySchema.extend({
  clinic_id: z.string().uuid().optional(),
  role:      z.nativeEnum(UserRole).optional(),
});

// ─── Inferred Request Types ───────────────────────────────────────────────────
export type LoginInput          = z.infer<typeof LoginSchema>;
export type CreateUserInput     = z.infer<typeof CreateUserSchema>;
export type CreateTeamMemberInput = z.infer<typeof CreateTeamMemberSchema>;
export type UpdateUserInput     = z.infer<typeof UpdateUserSchema>;
export type ListUsersQueryInput = z.infer<typeof ListUsersQuerySchema>;

export type UpdateUserData = {
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: UserRole;
  clinic_id?: string | null;
  password_hash?: string;
};


