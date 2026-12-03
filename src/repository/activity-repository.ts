import { db } from "../prisma/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { pageOffset, type PaginatedResult } from "../types/pagination";
import { actionsIn, type ActivityAction, type ActivityCategory } from "../config/activity";

export interface ActivityEntry {
  id: string;
  clinic_id: string | null;
  actor_id: string | null;
  actor_name: string;
  actor_role: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  summary: string;
  created_at: string;
}

export interface NewActivity {
  clinic_id: string | null;
  actor_id: string | null;
  actor_name: string;
  actor_role: string | null;
  action: ActivityAction;
  target_type: string;
  target_id: string | null;
  summary: string;
}

const FIELDS = ["id", "clinic_id", "actor_id", "actor_name", "actor_role", "action", "target_type", "target_id", "summary", "created_at"] as const;

/** The activity log: insert-only (no update or delete exists, on purpose). */
export class ActivityRepository {
  static async add(entry: NewActivity): Promise<void> {
    await db.orm.public.ActivityLog.create(entry);
  }

  /**
   * One page, newest first. `clinicId` undefined = every clinic (SuperAdmin);
   * `category` narrows to its actions; `search` matches the sentence or the
   * person's name (case-insensitive).
   */
  static async findPage(filter: {
    clinicId?: string;
    category?: ActivityCategory;
    search?: string;
    page: number;
    limit: number;
  }): Promise<PaginatedResult<ActivityEntry>> {
    let query = db.orm.public.ActivityLog.select(...FIELDS);
    if (filter.clinicId) query = query.where({ clinic_id: filter.clinicId });
    if (filter.category) {
      const actions = actionsIn(filter.category);
      query = query.where((a) => a.action.in(actions));
    }
    if (filter.search) {
      const pattern = `%${filter.search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      query = query.where((a) => or(a.summary.ilike(pattern), a.actor_name.ilike(pattern)));
    }
    const [data, agg] = await Promise.all([
      query.orderBy((a) => a.created_at.desc()).limit(filter.limit).offset(pageOffset(filter)).all(),
      query.aggregate((a) => ({ count: a.count() })),
    ]);
    return { data: data as ActivityEntry[], total: agg.count };
  }
}
