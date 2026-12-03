import { NextRequest, NextResponse } from "next/server";
import { actorFrom, nameOf, recordActivity } from "@/services/activity";
import { hashPassword } from "@/lib/password";
import { auth } from "../../../../lib/auth";
import { UserRepository } from "../../../../repository/user-repository";
import { ClinicRepository } from "../../../../repository/clinic-repository";
import { isUniqueViolation } from "../../../../lib/db-errors";
import { UpdateUserData, UpdateUserSchema, UserRole } from "../../../../types/users";
import { checkTeamAccess } from "../../../../services/access";
import { clinicReadOnlyError } from "../../../../services/api-guard";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/users/[id]
 *
 * Retrieves a user by ID with role-based and multi-tenant access control:
 *   - SuperAdmin: Can view any user.
 *   - Admin: Can only view users belonging to their own clinic.
 *   - Staff: Can only view their own user profile.
 *
 * Responses:
 *   200  { user: PublicUser }
 *   401  Unauthorized
 *   403  Forbidden
 *   404  User not found
 */
export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const targetUser = await UserRepository.findById(id);
  if (!targetUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const callerRole = session.user.role;

  // Access control. can_manage tells the pages whether the caller may edit this
  // user (details and access), so they can hide what the API would refuse.
  if (callerRole === UserRole.SuperAdmin) {
    return NextResponse.json({ user: targetUser, can_manage: true }, { status: 200 });
  }

  if (callerRole === UserRole.Admin) {
    if (targetUser.id === session.user.id) {
      return NextResponse.json({ user: targetUser, can_manage: false }, { status: 200 });
    }
    // Same clinic and can_view on "Staff" / "Admins" for the target's role
    const denied = await checkTeamAccess(session.user, targetUser, "can_view");
    if (denied) {
      return NextResponse.json({ error: `Forbidden: ${denied}` }, { status: 403 });
    }
    const canManage = (await checkTeamAccess(session.user, targetUser, "can_edit")) === null;
    return NextResponse.json({ user: targetUser, can_manage: canManage }, { status: 200 });
  }

  if (callerRole === UserRole.Staff) {
    if (targetUser.id !== session.user.id) {
      return NextResponse.json(
        { error: "Forbidden: Staff can only view their own profile" },
        { status: 403 }
      );
    }
    return NextResponse.json({ user: targetUser, can_manage: false }, { status: 200 });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

/**
 * PATCH /api/users/[id]
 *
 * Updates an existing user's information:
 *   - SuperAdmin: Can update any field on any user, but cannot create a second SuperAdmin
 *                 or remove the role from the only one.
 *   - Admin: Can update their own info, and Staff/Admins in their clinic who are below them
 *            (created by them, or by someone they created) when they have can_edit on
 *            "Staff"/"Admins". Cannot change clinic_id, anyone's role, or another user's
 *            email or password (that would let them sign in as that user).
 *   - Staff: Can only update their own first_name and last_name.
 *   - Nobody changes their own password here: POST /api/auth/password (needs the current one).
 *
 * Responses:
 *   200  { message: "User updated successfully", user: PublicUser }
 *   400  Malformed JSON or validation error
 *   401  Unauthorized
 *   403  Forbidden
 *   404  User not found
 *   409  Email already in use / a SuperAdmin already exists
 */
export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // A clinic whose subscription has ended is read-only
  const readOnly = await clinicReadOnlyError(session.user);
  if (readOnly) return readOnly;

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = UpdateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const targetUser = await UserRepository.findById(id);
  if (!targetUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Your own password changes only through POST /api/auth/password, which asks for the current one
  if (parsed.data.password && targetUser.id === session.user.id) {
    return NextResponse.json(
      { error: "Forbidden: Change your own password from your Account page" },
      { status: 403 }
    );
  }

  const callerRole = session.user.role;
  const callerClinicId = session.user.clinic_id;

  // Authorization and permission boundary checks
  if (callerRole === UserRole.SuperAdmin) {
    // SuperAdmin can update any user and fields, but the platform keeps exactly one SuperAdmin
    const targetIsSuperAdmin = targetUser.role === UserRole.SuperAdmin;

    if (!targetIsSuperAdmin && parsed.data.role === UserRole.SuperAdmin) {
      return NextResponse.json(
        { error: "Only one SuperAdmin is allowed on the platform" },
        { status: 409 }
      );
    }
    if (targetIsSuperAdmin && parsed.data.role !== undefined && parsed.data.role !== UserRole.SuperAdmin) {
      return NextResponse.json(
        { error: "Bad Request: The SuperAdmin role cannot be removed from the only SuperAdmin" },
        { status: 400 }
      );
    }
    if (targetIsSuperAdmin && parsed.data.clinic_id) {
      return NextResponse.json(
        { error: "Bad Request: A SuperAdmin cannot belong to a clinic" },
        { status: 400 }
      );
    }
  } else if (callerRole === UserRole.Admin) {
    // Their own profile, or a team member below them they have can_edit on ("Staff" / "Admins")
    if (targetUser.id !== session.user.id) {
      const denied = await checkTeamAccess(session.user, targetUser, "can_edit");
      if (denied) {
        return NextResponse.json({ error: `Forbidden: ${denied}` }, { status: 403 });
      }

      // Setting someone else's email or password would let the Admin sign in as
      // them and use all of their access, past the ceiling
      const changesEmail = parsed.data.email !== undefined && parsed.data.email !== targetUser.email;
      if (changesEmail || parsed.data.password) {
        return NextResponse.json(
          { error: "Forbidden: Only the user themselves or the SuperAdmin can change their email or password" },
          { status: 403 }
        );
      }
    }

    // Admins cannot change clinic_id
    if (parsed.data.clinic_id !== undefined && parsed.data.clinic_id !== callerClinicId) {
      return NextResponse.json(
        { error: "Forbidden: Cannot reassign user to another clinic" },
        { status: 403 }
      );
    }

    // Admins cannot change roles (promoting Staff or demoting Admins goes through the SuperAdmin)
    if (parsed.data.role && parsed.data.role !== targetUser.role) {
      return NextResponse.json(
        { error: "Forbidden: Admins cannot change a user's role" },
        { status: 403 }
      );
    }
  } else if (callerRole === UserRole.Staff) {
    // Staff can only update their own profile
    if (targetUser.id !== session.user.id) {
      return NextResponse.json(
        { error: "Forbidden: Staff can only update their own profile" },
        { status: 403 }
      );
    }

    // Staff cannot update role, clinic_id, or email
    if (
      parsed.data.role !== undefined ||
      parsed.data.clinic_id !== undefined ||
      parsed.data.email !== undefined
    ) {
      return NextResponse.json(
        { error: "Forbidden: Staff may only update first_name or last_name" },
        { status: 403 }
      );
    }
  } else {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Admin and Staff must keep a clinic (contract: clinic_id is null only for SuperAdmin)
  if (targetUser.role !== UserRole.SuperAdmin && parsed.data.clinic_id === null) {
    return NextResponse.json(
      { error: "Validation failed", details: { fieldErrors: { clinic_id: ["Admin and Staff users must be assigned to a clinic."] } } },
      { status: 400 }
    );
  }

  // A new clinic must exist, otherwise the update fails on the foreign key
  if (parsed.data.clinic_id && parsed.data.clinic_id !== targetUser.clinic_id) {
    if (!(await ClinicRepository.exists(parsed.data.clinic_id))) {
      return NextResponse.json(
        { error: "Validation failed", details: { fieldErrors: { clinic_id: ["Clinic not found."] } } },
        { status: 400 }
      );
    }
  }

  // Check email uniqueness if changing email
  if (parsed.data.email && parsed.data.email !== targetUser.email) {
    const emailTaken = await UserRepository.emailExistsExcept(parsed.data.email, id);
    if (emailTaken) {
      return NextResponse.json({ error: "Email already in use" }, { status: 409 });
    }
  }

  // Prepare payload
  const updatePayload: UpdateUserData = {};

  if (parsed.data.first_name !== undefined) updatePayload.first_name = parsed.data.first_name;
  if (parsed.data.last_name !== undefined) updatePayload.last_name = parsed.data.last_name;
  if (parsed.data.email !== undefined) updatePayload.email = parsed.data.email;
  if (parsed.data.role !== undefined) updatePayload.role = parsed.data.role;
  if (parsed.data.clinic_id !== undefined) updatePayload.clinic_id = parsed.data.clinic_id;

  if (parsed.data.password) {
    updatePayload.password_hash = await hashPassword(parsed.data.password);
  }

  // Another request can take the email between the check above and this write;
  // the @unique on email then rejects it, which we report as 409, not 500.
  let updatedUser;
  try {
    updatedUser = await UserRepository.updateUser(id, updatePayload);
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json({ error: "Email already in use" }, { status: 409 });
    }
    throw error;
  }

  // What changed, in words (a password set by someone else is noted, never shown)
  const changes: string[] = [];
  if (updatePayload.first_name !== undefined && updatePayload.first_name !== targetUser.first_name) changes.push("first name");
  if (updatePayload.last_name !== undefined && updatePayload.last_name !== targetUser.last_name) changes.push("last name");
  if (updatePayload.email !== undefined && updatePayload.email !== targetUser.email) changes.push(`email ${targetUser.email} → ${updatePayload.email}`);
  if (updatePayload.role !== undefined && updatePayload.role !== targetUser.role) changes.push(`role ${targetUser.role} → ${updatePayload.role}`);
  if (updatePayload.clinic_id !== undefined && updatePayload.clinic_id !== targetUser.clinic_id) changes.push("moved to another clinic");
  if (updatePayload.password_hash) changes.push("set a new password");
  if (changes.length > 0) {
    await recordActivity(actorFrom(session), {
      clinicId: updatedUser?.clinic_id ?? targetUser.clinic_id,
      action: "user.updated",
      target: { type: "user", id },
      summary: `Edited ${targetUser.role} ${nameOf(targetUser)}: ${changes.join(", ")}`,
    });
  }
  return NextResponse.json(
    { message: "User updated successfully", user: updatedUser },
    { status: 200 }
  );
}

/**
 * DELETE /api/users/[id]
 *
 * Deletes a user by ID:
 *   - SuperAdmin: Can delete any user (except themselves, and cannot delete the last SuperAdmin).
 *   - Admin: Can delete Staff/Admins in their own clinic when they have can_delete on "Staff"/"Admins".
 *   - Staff: Forbidden (403).
 *
 * Responses:
 *   204  No Content (user deleted successfully)
 *   400  Bad request (self-deletion or deleting last SuperAdmin)
 *   401  Unauthorized
 *   403  Forbidden
 *   404  User not found
 */
export async function DELETE(
  _request: NextRequest,
  context: RouteContext
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // A clinic whose subscription has ended is read-only
  const readOnly = await clinicReadOnlyError(session.user);
  if (readOnly) return readOnly;

  const { id } = await context.params;

  // Prevent self-deletion
  if (id === session.user.id) {
    return NextResponse.json(
      { error: "Bad Request: You cannot delete your own account" },
      { status: 400 }
    );
  }

  const targetUser = await UserRepository.findById(id);
  if (!targetUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const callerRole = session.user.role;

  if (callerRole === UserRole.SuperAdmin) {
    // If target is SuperAdmin, ensure at least one other SuperAdmin remains
    if (targetUser.role === UserRole.SuperAdmin) {
      const superAdmins = await UserRepository.findAll({ role: UserRole.SuperAdmin });
      if (superAdmins.length <= 1) {
        return NextResponse.json(
          { error: "Bad Request: Cannot delete the last SuperAdmin in the system" },
          { status: 400 }
        );
      }
    }
  } else if (callerRole === UserRole.Admin) {
    // Same clinic, and can_delete on "Staff" or "Admins" for the target's role
    const denied = await checkTeamAccess(session.user, targetUser, "can_delete");
    if (denied) {
      return NextResponse.json({ error: `Forbidden: ${denied}` }, { status: 403 });
    }
  } else {
    // Staff cannot delete users
    return NextResponse.json(
      { error: "Forbidden: Staff are not permitted to delete users" },
      { status: 403 }
    );
  }

  await UserRepository.deleteUser(id);
  await recordActivity(actorFrom(session), {
    clinicId: targetUser.clinic_id,
    action: "user.deleted",
    target: { type: "user", id },
    summary: `Removed ${targetUser.role} ${nameOf(targetUser)} (${targetUser.email})`,
  });
  return new NextResponse(null, { status: 204 });
}
