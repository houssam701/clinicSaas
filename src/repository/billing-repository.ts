import { and, or } from "@prisma/orm-postgres/orm-client";
import { db } from "../prisma/db";
import { searchPatterns } from "../lib/search-words";
import { pageOffset, type PaginatedResult, type PaginationInput } from "../types/pagination";
import type { BillingFilter } from "../types/billing";

export interface BillingClinic {
  id: string;
  name: string;
  clinic_type: string;
  currency: string;
  trial_ends_at: string | null;
  paid_until: string | null;
}

/**
 * The Billing page across clinics. Status filters run in the database with
 * the same rules as subscriptionStatus (src/lib/subscription.ts): paid when
 * paid_until is today or later; on trial when not paid and trial_ends_at is
 * today or later; expired when neither but one of them is set; none when
 * both are empty. `soon` is the last day counted as "ending soon".
 */
export class BillingRepository {
  static async clinicsPage(
    filter: { status: BillingFilter; search?: string } & PaginationInput,
    today: string,
    soon: string
  ): Promise<PaginatedResult<BillingClinic>> {
    const build = () => {
      let q = db.orm.public.Clinic.select("id", "name", "clinic_type", "currency", "trial_ends_at", "paid_until");
      // Every word must match the clinic name
      for (const pattern of searchPatterns(filter.search)) q = q.where((c) => c.name.ilike(pattern));
      switch (filter.status) {
        case "active":
          return q.where((c) => c.paid_until.gte(today));
        case "trial":
          return q.where((c) => and(or(c.paid_until.isNull(), c.paid_until.lt(today)), c.trial_ends_at.gte(today)));
        case "expired":
          return q.where((c) =>
            and(
              or(c.paid_until.isNull(), c.paid_until.lt(today)),
              or(c.trial_ends_at.isNull(), c.trial_ends_at.lt(today)),
              or(c.paid_until.isNotNull(), c.trial_ends_at.isNotNull())
            )
          );
        case "none":
          return q.where((c) => and(c.paid_until.isNull(), c.trial_ends_at.isNull()));
        case "ending_soon":
          return q.where((c) =>
            or(
              and(c.paid_until.gte(today), c.paid_until.lte(soon)),
              and(or(c.paid_until.isNull(), c.paid_until.lt(today)), c.trial_ends_at.gte(today), c.trial_ends_at.lte(soon))
            )
          );
        default:
          return q;
      }
    };

    const [data, agg] = await Promise.all([
      build().orderBy((c) => c.name.asc()).limit(filter.limit).offset(pageOffset(filter)).all(),
      build().aggregate((a) => ({ count: a.count() })),
    ]);
    return { data: data as BillingClinic[], total: agg.count };
  }

  /** Each clinic's latest payment (by date received); one small query per clinic on the page. */
  static async lastPayments(clinicIds: string[]) {
    const rows = await Promise.all(
      clinicIds.map((id) =>
        db.orm.public.SubscriptionPayment
          .select("clinic_id", "amount", "currency", "paid_on", "months")
          .where({ clinic_id: id })
          .orderBy((p) => p.paid_on.desc())
          .first()
      )
    );
    return new Map(rows.filter((r): r is NonNullable<typeof r> => !!r).map((r) => [r.clinic_id, r]));
  }

  /** Money received on or after `since` (YYYY-MM-DD), per currency. */
  static async receivedSince(since: string) {
    return db.orm.public.SubscriptionPayment
      .where((p) => p.paid_on.gte(since))
      .groupBy("currency")
      .aggregate((a) => ({ amount: a.sum("amount"), payments: a.count() }));
  }

  /** The latest payments recorded across all clinics. */
  static async recentPayments(limit: number) {
    return db.orm.public.SubscriptionPayment
      .select("id", "amount", "currency", "months", "paid_on", "method", "clinic_id")
      .include("clinic", (c) => c.select("id", "name"))
      .orderBy((p) => p.created_at.desc())
      .limit(limit)
      .all();
  }
}
