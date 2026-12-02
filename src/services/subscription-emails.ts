import { SubscriptionEmailRepository } from "../repository/subscription-email-repository";
import { capitalizeName } from "../lib/person-name";
import { getEmailSender, EmailSendError, type EmailSender } from "./email";
import { subscriptionEndingEmail } from "../emails/subscription-ending";
import { endingEmailStep, platformToday, readOnlyFrom, subscriptionStatus } from "../lib/subscription";
import { formatDate } from "../lib/patient-format";
import { addDays } from "../lib/time-zone";
import { SUPPORT_EMAIL } from "../config/support";
import { ENDING_EMAIL_BATCH_SIZE, ENDING_EMAIL_HOURS } from "../config/subscriptions";
import { REMINDER_SEND_INTERVAL_MS } from "../config/reminders";
import { JOB_TIME_BUDGET_MS } from "../config/cron";

export interface EndingEmailRunResult {
  /** Clinics with an email step due in this run */
  due: number;
  /** Emails sent (one per admin) */
  sent: number;
  /** Will not be retried (e.g. invalid address) */
  failedPermanently: number;
  /** Clinics given back; the next run retries */
  retryLater: number;
  /** Already sent, or another run took them first */
  skipped: number;
  /** Clinics left for the next run: this run reached its time budget */
  deferred: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * One run of the "ending soon" job: emails each clinic's admins 48 and 24
 * hours before the clinic becomes read-only (ENDING_EMAIL_HOURS), for trials
 * and paid subscriptions alike. Each step is claimed on the clinic before
 * sending, so overlapping or repeated runs never send it twice; a late run
 * sends only the latest step due. If no admin could be reached because of a
 * temporary failure, the claim is given back and the next run retries.
 * Addresses are never logged. The run stops after `budgetMs`
 * (JOB_TIME_BUDGET_MS), before claiming the next clinic, so the scheduler gets
 * its answer in time; the rest go on the next run.
 */
export async function sendSubscriptionEndingEmails(
  now = new Date(),
  sender?: EmailSender,
  budgetMs = JOB_TIME_BUDGET_MS
): Promise<EndingEmailRunResult> {
  const startedAt = Date.now();
  const today = platformToday(now);
  const furthest = Math.max(...ENDING_EMAIL_HOURS);
  const candidates = await SubscriptionEmailRepository.endingBetween(
    today,
    addDays(today, Math.ceil(furthest / 24)),
    ENDING_EMAIL_BATCH_SIZE
  );
  const result: EndingEmailRunResult = { due: 0, sent: 0, failedPermanently: 0, retryLater: 0, skipped: 0, deferred: 0 };

  let mailer: EmailSender | null = sender ?? null;
  let first = true;
  for (const clinic of candidates) {
    const status = subscriptionStatus(clinic, today);
    if ((status.state !== "trial" && status.state !== "active") || !status.endsOn) continue;
    const hours = endingEmailStep(status.endsOn, now);
    if (!hours) continue;
    result.due++;
    // Out of time: answer now (a clinic is never cut in half); it goes on the next run
    if (Date.now() - startedAt > budgetMs) {
      result.deferred++;
      continue;
    }

    const previous = { ending_email_for: clinic.ending_email_for, ending_email_hours: clinic.ending_email_hours };
    if (!(await SubscriptionEmailRepository.claim(clinic.id, status.endsOn, hours))) {
      result.skipped++;
      continue;
    }

    mailer ??= getEmailSender();
    const admins = await SubscriptionEmailRepository.admins(clinic.id);
    let reached = 0;
    let temporary = 0;
    for (const admin of admins) {
      if (!first) await sleep(REMINDER_SEND_INTERVAL_MS);
      first = false;
      try {
        await mailer.send(
          subscriptionEndingEmail({
            to: admin.email,
            firstName: capitalizeName(admin.first_name),
            clinicName: clinic.name,
            trial: status.state === "trial",
            hours,
            endsOn: formatDate(status.endsOn, "long"),
            readOnlyOn: formatDate(readOnlyFrom(status.endsOn).toISOString().slice(0, 10), "long"),
            supportEmail: SUPPORT_EMAIL,
          })
        );
        reached++;
        result.sent++;
      } catch (error) {
        if (error instanceof EmailSendError && error.permanent) {
          result.failedPermanently++;
        } else {
          temporary++;
          console.error(`[subscription-emails] clinic ${clinic.id}: send failed, will retry`, error instanceof Error ? error.message : error);
        }
      }
    }
    // Nobody reached and at least one failure may pass later: try the step again next run
    if (reached === 0 && temporary > 0) {
      await SubscriptionEmailRepository.release(clinic.id, previous);
      result.retryLater++;
    }
  }
  return result;
}
