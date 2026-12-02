import { NextRequest, NextResponse } from "next/server";
import { sendDueReminders } from "@/services/appointment-reminders";
import { cronAuthError } from "@/services/cron-auth";

/**
 * GET /api/cron/appointment-reminders
 *
 * Sends the appointment reminders that are due (see sendDueReminders). Meant
 * for a scheduler (Vercel Cron, a server cron, GitHub Actions, cron-job.org…)
 * every 15 minutes; safe to call more often or twice at once. Answers within about
 * 20 seconds (JOB_TIME_BUDGET_MS): what is left (deferred) goes next run.
 *
 * Auth:   Authorization: Bearer <CRON_SECRET>  (not a user session)
 *
 * Responses:
 *   200  { due, sent, failedPermanently, retryLater, skipped, deferred }  (counts only, no patient data)
 *   401  Missing or wrong secret
 *   503  CRON_SECRET not set (or shorter than 32 characters): the job is off
 */
export async function GET(request: NextRequest) {
  const denied = cronAuthError(request);
  if (denied) return denied;

  const result = await sendDueReminders();
  return NextResponse.json(result, { status: 200, headers: { "Cache-Control": "no-store" } });
}
