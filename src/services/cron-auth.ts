import { NextResponse, type NextRequest } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";

/** Shorter secrets are refused: the job must not be guessable. */
const MIN_SECRET_LENGTH = 32;

/** Constant-time comparison (hashing first makes the lengths equal). */
function sameSecret(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/**
 * The check every /api/cron/* job starts with: `Authorization: Bearer <CRON_SECRET>`.
 * Returns null when allowed, else the response to send:
 *   401  missing or wrong secret
 *   503  CRON_SECRET not set (or shorter than 32 characters): the jobs are off
 */
export function cronAuthError(request: NextRequest): NextResponse | null {
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  if (secret.length < MIN_SECRET_LENGTH) {
    return NextResponse.json({ error: "Scheduled jobs are not configured (CRON_SECRET)." }, { status: 503 });
  }
  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!given || !sameSecret(given, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}
