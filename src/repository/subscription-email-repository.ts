import { and, or } from "@prisma/orm-postgres/orm-client";
import { db } from "../prisma/db";
import { UserRole } from "../types/users";

export interface EndingEmailClinic {
  id: string;
  name: string;
  trial_ends_at: string | null;
  paid_until: string | null;
  ending_email_for: string | null;
  ending_email_hours: number | null;
}

/** What was last sent, to give a claim back as it was. */
export type EndingEmailMark = Pick<EndingEmailClinic, "ending_email_for" | "ending_email_hours">;

/** "Ending soon" emails to clinic admins: who may need one, and the one-time claim per step. */
export class SubscriptionEmailRepository {
  /**
   * Clinics whose trial or paid period ends between `from` and `to`
   * (YYYY-MM-DD, inclusive). The caller works out which period applies
   * (subscriptionStatus): a trial ending while paid ahead needs no email.
   */
  static async endingBetween(from: string, to: string, limit: number): Promise<EndingEmailClinic[]> {
    return db.orm.public.Clinic
      .select("id", "name", "trial_ends_at", "paid_until", "ending_email_for", "ending_email_hours")
      .where((c) =>
        or(and(c.paid_until.gte(from), c.paid_until.lte(to)), and(c.trial_ends_at.gte(from), c.trial_ends_at.lte(to)))
      )
      .orderBy((c) => c.id.asc())
      .limit(limit)
      .all();
  }

  /** The clinic's admins (who get the email). */
  static async admins(clinicId: string): Promise<{ first_name: string; email: string }[]> {
    return db.orm.public.User
      .select("first_name", "email")
      .where({ clinic_id: clinicId, role: UserRole.Admin })
      .all();
  }

  /**
   * Marks step `hours` of the period ending on `endsOn` as sent, only if it
   * (or a later step) was not yet (a conditional update): overlapping runs
   * never send the same email twice. A new end date (renewal) starts over.
   * True when this caller got it.
   */
  static async claim(clinicId: string, endsOn: string, hours: number): Promise<boolean> {
    const count = await db.orm.public.Clinic
      .where({ id: clinicId })
      .where((c) =>
        or(c.ending_email_for.isNull(), c.ending_email_for.neq(endsOn), c.ending_email_hours.isNull(), c.ending_email_hours.gt(hours))
      )
      .updateAndCount({ ending_email_for: endsOn, ending_email_hours: hours });
    return count === 1;
  }

  /** Gives a claim back after a temporary failure, so the next run retries. */
  static async release(clinicId: string, previous: EndingEmailMark): Promise<void> {
    await db.orm.public.Clinic.where({ id: clinicId }).updateAndCount(previous);
  }
}
