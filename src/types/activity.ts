import { z } from "../lib/zod";
import { PaginationQuerySchema } from "./pagination";
import { ACTIVITY_CATEGORIES, type ActivityCategory } from "../config/activity";
import type { ActivityEntry } from "../repository/activity-repository";

export type { ActivityEntry };

/** GET /api/activity */
export const ActivityQuerySchema = PaginationQuerySchema.extend({
  category: z.enum(Object.keys(ACTIVITY_CATEGORIES) as [ActivityCategory, ...ActivityCategory[]]).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  /** SuperAdmin only: one clinic (otherwise every clinic, platform actions included) */
  clinic_id: z.string().uuid().optional(),
});
