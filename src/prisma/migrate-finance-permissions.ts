import "dotenv/config";
import { db, connectDatabase } from "./db";
import { PERMISSION_ACTIONS } from "../config/permissions";

/** The old billing modules, now one "Finances" module checked by every invoice and payment route. */
const OLD_MODULES = ["Invoices", "Payments"];

/**
 * One-off: turns each user's "Invoices" and "Payments" rows into one "Finances"
 * row that allows what either of them allowed (merged with any "Finances" row
 * the user already has), then deletes the old rows. Without it, those users
 * lose billing access, and the access screens list the old rows as unknown.
 *
 * Each user is done in one transaction. Safe to run again: users with no old
 * rows are skipped.
 *
 * Deploy: run it with the backfill, right after npm run db:update.
 *
 *   npx tsx src/prisma/migrate-finance-permissions.ts
 */
async function main() {
  await connectDatabase();

  const oldRows = await db.orm.public.UserPermission
    .select("user_id")
    .where((p) => p.module_name.in(OLD_MODULES))
    .all();
  const userIds = [...new Set(oldRows.map((r) => r.user_id))];

  for (const userId of userIds) {
    await db.transaction(async (tx) => {
      const rows = await tx.orm.public.UserPermission
        .where((p) => p.module_name.in([...OLD_MODULES, "Finances"]))
        .where({ user_id: userId })
        .all();

      const merged = Object.fromEntries(
        PERMISSION_ACTIONS.map((action) => [action, rows.some((row) => row[action])])
      ) as Record<(typeof PERMISSION_ACTIONS)[number], boolean>;
      // Any action implies view, as everywhere else
      if (merged.can_create || merged.can_edit || merged.can_delete) merged.can_view = true;

      await tx.orm.public.UserPermission
        .where((p) => p.module_name.in([...OLD_MODULES, "Finances"]))
        .where({ user_id: userId })
        .deleteAndCount();
      await tx.orm.public.UserPermission.create({ user_id: userId, module_name: "Finances", ...merged });
    });
  }

  console.log(`Done: moved ${oldRows.length} old row(s) of ${userIds.length} user(s) to "Finances".`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
