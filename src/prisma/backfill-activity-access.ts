import "dotenv/config";
import { db, connectDatabase } from "./db";

/**
 * One-off: the new activity log is seen through the "Activity" permission
 * (View only, Admins only). Every existing Admin gets View on Activity; the
 * SuperAdmin (or their admin) can take it away per person.
 * Safe to run again: Admins who already have an Activity row are skipped.
 *
 *   npx tsx src/prisma/backfill-activity-access.ts
 */
async function main() {
  await connectDatabase();

  const admins = await db.orm.public.User.select("id").where({ role: "Admin" }).all();
  let granted = 0;

  for (const { id } of admins) {
    const existing = await db.orm.public.UserPermission
      .where({ user_id: id, module_name: "Activity" })
      .aggregate((a) => ({ count: a.count() }));
    if (existing.count > 0) continue;

    await db.orm.public.UserPermission.create({
      user_id: id,
      module_name: "Activity",
      can_view: true,
      can_create: false,
      can_edit: false,
      can_delete: false,
    });
    granted++;
  }

  console.log(`Done: Activity (view) granted to ${granted} of ${admins.length} Admin(s).`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
