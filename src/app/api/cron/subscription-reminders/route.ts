import { NextRequest, NextResponse } from "next/server";
import { sendSubscriptionEndingEmails } from "@/services/subscription-emails";
import { cronAuthError } from "@/services/cron-auth";

/**
 * GET /api/cron/subscription-reminders
 *
 * Emails each clinic's admins 48 and 24 hours before their trial or paid
 * subscription ends and the clinic becomes read-only (see
 * sendSubscriptionEndingEmails). Meant for a scheduler every hour; safe to
 * call more often or twice at once (each email goes out once). Answers within
 * about 20 seconds (JOB_TIME_BUDGET_MS): what is left (deferred) goes next run.
 *
 * Auth:   Authorization: Bearer <CRON_SECRET>  (not a user session)
 *
 * Responses:
 *   200  { due, sent, failedPermanently, retryLater, skipped, deferred }  (counts only)
 *   401  Missing or wrong secret
 *   503  CRON_SECRET not set (or shorter than 32 characters): the job is off
 */
export async function GET(request: NextRequest) {
  const denied = cronAuthError(request);
  if (denied) return denied;

  const result = await sendSubscriptionEndingEmails();
  return NextResponse.json(result, { status: 200, headers: { "Cache-Control": "no-store" } });
}
