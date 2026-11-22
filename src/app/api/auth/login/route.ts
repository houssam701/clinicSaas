import { NextRequest, NextResponse } from "next/server";
import { AuthError } from "next-auth";
import { signIn, TooManyAttemptsError } from "../../../../lib/auth";
import { describeWait } from "../../../../services/attempt-limit";
import { LoginSchema, UserRole } from "../../../../types/users";
import { UserRepository } from "../../../../repository/user-repository";
import { getHomePathForRole } from "../../../../services/role-routing";
import { PATHS } from "../../../../config/path";

/**
 * POST /api/auth/login
 *
 * Custom login endpoint that accepts JSON (no CSRF token required).
 * Delegates credential validation and password verification directly to
 * NextAuth's `authorize` callback, which sets the HttpOnly JWT session cookie.
 *
 * Body:
 *   email    string  (valid email)
 *   password string  (min 8 chars)
 *
 * Responses:
 *   200  { message, redirectTo }  (redirectTo = the user's role home path)
 *   400  Zod validation error or malformed JSON
 *   401  Invalid email or password
 *   503  Sign-in misconfigured on the server (logged); no session was created
 *   429  Too many wrong passwords for this email lately ({ error, retry_after }, Retry-After header)
 */
export async function POST(request: NextRequest) {
  // 1. Parse + validate body with Zod
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // 2. Delegate authentication to NextAuth — verifies password in authorize callback
  // and sets the HttpOnly JWT cookie in the response.
  let result: unknown;
  try {
    result = await signIn("credentials", {
      email:    parsed.data.email,
      password: parsed.data.password,
      redirect: false, // Do not redirect — return JSON response
      redirectTo: PATHS.home, // success returns this; a failure returns an /api/auth/ URL (checked below)
    });
  } catch (error) {
    if (error instanceof TooManyAttemptsError) {
      return NextResponse.json(
        {
          error: `Too many failed sign-in attempts. Try again in ${describeWait(error.retryAfterSeconds)}.`,
          retry_after: error.retryAfterSeconds,
        },
        { status: 429, headers: { "Retry-After": String(error.retryAfterSeconds) } }
      );
    }
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }
    throw error;
  }
  // A server-side problem (e.g. AUTH_URL missing in production: UntrustedHost) is
  // not thrown: signIn returns its own /api/auth/... URL (the callback or the
  // error page) instead of the page to go to. No session was created, so never
  // report success.
  const landing = new URL(typeof result === "string" ? result : "/api/auth/", "http://localhost");
  if (landing.pathname.startsWith("/api/auth/")) {
    console.error(`Sign-in failed on the server (${landing.searchParams.get("error") ?? "no session created"}). Check AUTH_URL / AUTH_TRUST_HOST.`);
    return NextResponse.json({ error: "Sign-in is unavailable right now. Try again later." }, { status: 503 });
  }

  // 3. Tell the caller where this user's role lands
  const user = await UserRepository.findByEmail(parsed.data.email);
  const redirectTo = user ? getHomePathForRole(user.role as UserRole) : PATHS.home;

  return NextResponse.json(
    { message: "Logged in successfully", redirectTo },
    { status: 200 }
  );
}

