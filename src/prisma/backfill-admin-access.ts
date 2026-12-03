import "dotenv/config";
import { db, connectDatabase } from "./db";
import { PERMISSION_MODULES } from "../config/permissions";

/**
 * One-off: Admins used to bypass every permission check. Now they are checked
 * like Staff, so every existing Admin without any permission rows gets full
 * access, keeping what they could do before. Safe to run again: Admins who
 * already have rows are skipped.
 *
 * Required on deploy: run it right after npm run db:update, before the new code
 * serves requests, or every existing Admin is refused everywhere.
 *
 * Each Admin is done in one transaction: if the script stops halfway, that
 * Admin has all rows or none, so the next run finishes them.
 *
 *   npx tsx src/prisma/backfill-admin-access.ts
 */
async function main() {
  await connectDatabase();

  const admins = await db.orm.public.User.select("id", "email").where({ role: "Admin" }).all();
  let updated = 0;

  for (const admin of admins) {
    const granted = await db.transaction(async (tx) => {
      const existing = await tx.orm.public.UserPermission
        .where({ user_id: admin.id })
        .aggregate((a) => ({ count: a.count() }));
      if (existing.count > 0) return false;

      for (const module_name of PERMISSION_MODULES) {
        await tx.orm.public.UserPermission.create({
          user_id: admin.id,
          module_name,
          can_view: true,
          can_create: true,
          can_edit: true,
          can_delete: true,
        });
      }
      return true;
    });
    if (!granted) continue;
    updated++;
    console.log(`✅ Full access granted to ${admin.email}`);
  }

  console.log(`Done: ${updated} of ${admins.length} admin(s) updated.`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
