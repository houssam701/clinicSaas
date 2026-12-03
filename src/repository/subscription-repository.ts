import { db } from "../prisma/db";
import type { Numeric } from "@prisma/orm-postgres/target/codec-types";
import { pageOffset, type PaginatedResult, type PaginationInput } from "../types/pagination";
import type { SubscriptionPaymentModel } from "../types/subscriptions";

const PAYMENT_FIELDS = [
  "id",
  "clinic_id",
  "amount",
  "currency",
  "months",
  "paid_on",
  "method",
  "note",
  "period_start",
  "period_end",
  "recorded_by_id",
  "created_at",
] as const;

export interface NewSubscriptionPayment {
  clinic_id: string;
  amount: string;
  currency: string;
  months: number;
  paid_on: string;
  method: string;
  note: string | null;
  period_start: string;
  period_end: string;
  recorded_by_id: string;
}

/**
 * A clinic's subscription payments (recorded by the SuperAdmin). The clinic's
 * paid_until always equals the latest period_end of its payments: both are
 * written in one transaction.
 */
export class SubscriptionRepository {
  /** One page of a clinic's payments, newest period first. */
  static async findPage(clinicId: string, paging: PaginationInput): Promise<PaginatedResult<SubscriptionPaymentModel>> {
    const [data, agg] = await Promise.all([
      db.orm.public.SubscriptionPayment
        .select(...PAYMENT_FIELDS)
        .where({ clinic_id: clinicId })
        .orderBy((p) => p.period_end.desc())
        .limit(paging.limit)
        .offset(pageOffset(paging))
        .all(),
      db.orm.public.SubscriptionPayment.where({ clinic_id: clinicId }).aggregate((a) => ({ count: a.count() })),
    ]);
    return { data: data as SubscriptionPaymentModel[], total: agg.count };
  }

  static async findById(id: string): Promise<SubscriptionPaymentModel | null> {
    return ((await db.orm.public.SubscriptionPayment.select(...PAYMENT_FIELDS).first({ id })) as SubscriptionPaymentModel | null) ?? null;
  }

  /** Saves the payment and moves the clinic's paid_until to its period end. */
  static async record(payment: NewSubscriptionPayment): Promise<SubscriptionPaymentModel> {
    return db.transaction(async (tx) => {
      // A validated amount string ("150.00") as the Numeric(12, 2) column type
      const created = await tx.orm.public.SubscriptionPayment
        .select(...PAYMENT_FIELDS)
        .create({ ...payment, amount: payment.amount as unknown as Numeric<12, 2> });
      await tx.orm.public.Clinic.where({ id: payment.clinic_id }).updateAndCount({ paid_until: payment.period_end });
      return created as SubscriptionPaymentModel;
    });
  }

  /**
   * Removes a payment recorded by mistake; paid_until goes back to the latest
   * period end of the payments left (none: not paid). Returns the new paid_until.
   */
  static async remove(id: string, clinicId: string): Promise<{ paidUntil: string | null } | null> {
    return db.transaction(async (tx) => {
      const deleted = await tx.orm.public.SubscriptionPayment.where({ id, clinic_id: clinicId }).deleteAndCount();
      if (deleted === 0) return null;
      const latest = await tx.orm.public.SubscriptionPayment
        .select("period_end")
        .where({ clinic_id: clinicId })
        .orderBy((p) => p.period_end.desc())
        .first();
      const paidUntil = latest?.period_end ?? null;
      await tx.orm.public.Clinic.where({ id: clinicId }).updateAndCount({ paid_until: paidUntil });
      return { paidUntil };
    });
  }
}
