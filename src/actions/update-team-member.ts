"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sendApiJson } from "@/lib/server-api";
import { API_PATHS, PATHS } from "@/config/path";
import {
  readUserForm,
  toUserFormState,
  type UserFormState,
} from "@/lib/user-form";

/**
 * Server Action: updateTeamMemberAction
 *
 * Bound to a user id by the team edit page. Sends the names (and the fixed
 * role) to PATCH /api/users/[id]: never the clinic (an Admin cannot move
 * people), the email or a password (only the user or the SuperAdmin may change
 * those; the API refuses them from an Admin).
 */
export async function updateTeamMemberAction(
  userId: string,
  _prevState: UserFormState,
  formData: FormData
): Promise<UserFormState> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { password, clinic_id, email, ...rest } = readUserForm(formData);
  const response = await sendApiJson(API_PATHS.users.detail(userId), "PATCH", rest);

  if (response?.ok) {
    revalidatePath(PATHS.team.list());
    redirect(PATHS.team.list({ updated: 1 }));
  }
  return toUserFormState(response);
}
