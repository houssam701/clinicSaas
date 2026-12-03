import { db } from "../prisma/db";

/** An open transaction. Pass it to a repository method so its queries join that transaction. */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** What a read can run on: the database itself, or an open transaction. */
export type Queryable = Pick<Tx, "orm">;

/** Runs `work` in one transaction: everything it writes is saved together, or nothing is. */
export function inTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(work);
}
