import "dotenv/config";
import { connectDatabase } from "./db";
import { z } from "../lib/zod";
import { hashPassword } from "../lib/password";
import { normalizeEmail } from "../lib/email-address";
import { UserRepository } from "../repository/user-repository";
import { UserRole } from "../types/users";

/**
 * Creates a SuperAdmin (the platform owner), e.g. on a fresh database where
 * nobody can sign in yet. The password is typed in the terminal, hidden, and
 * asked twice; it is never passed on the command line (shell history) or
 * printed. Run it in your own terminal:
 *
 *   npx tsx src/prisma/create-superadmin.ts you@example.com
 *   npx tsx src/prisma/create-superadmin.ts you@example.com --first=Ana --last=Lopez
 *
 * Refuses an email that already has an account.
 */

const EmailSchema = z.string().trim().email("Enter a valid email address.");
const PasswordSchema = z.string().min(8, "Use at least 8 characters.").max(200, "Use at most 200 characters.");

/** Reads one line from the terminal without echoing it. */
function askHidden(question: string): Promise<string> {
  const stdin = process.stdin;
  if (!stdin.isTTY) {
    throw new Error("Run this in an interactive terminal: the password is typed, never passed as an argument.");
  }
  process.stdout.write(question);
  return new Promise((resolve, reject) => {
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(value);
        }
        if (ch === "\u0003") {
          stdin.setRawMode(false);
          process.stdout.write("\n");
          return reject(new Error("Canceled."));
        }
        if (ch === "\u0008" || ch === "\u007f") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

function flag(name: string): string | undefined {
  const arg = process.argv.find((a) => a.startsWith(`--${name}=`));
  return arg?.slice(name.length + 3).trim() || undefined;
}

async function main() {
  const emailArg = process.argv.slice(2).find((a) => !a.startsWith("--"));
  const email = EmailSchema.safeParse(emailArg ?? "");
  if (!email.success) {
    console.error("Usage: npx tsx src/prisma/create-superadmin.ts <email> [--first=Name] [--last=Name]");
    process.exitCode = 1;
    return;
  }

  await connectDatabase();
  const normalized = normalizeEmail(email.data);
  if (await UserRepository.findByEmail(normalized)) {
    console.error(`An account with ${normalized} already exists. Nothing was changed.`);
    process.exitCode = 1;
    return;
  }

  const password = PasswordSchema.safeParse(await askHidden("Password (hidden): "));
  if (!password.success) {
    console.error(password.error.issues[0]?.message ?? "Invalid password.");
    process.exitCode = 1;
    return;
  }
  if ((await askHidden("Repeat the password: ")) !== password.data) {
    console.error("The passwords do not match. Nothing was changed.");
    process.exitCode = 1;
    return;
  }

  const user = await UserRepository.createUser({
    first_name: flag("first") ?? "Platform",
    last_name: flag("last") ?? "Owner",
    email: normalized,
    password: password.data,
    role: UserRole.SuperAdmin,
    password_hash: await hashPassword(password.data),
    created_by_id: null,
  } as unknown as Parameters<typeof UserRepository.createUser>[0]);

  console.log(`SuperAdmin created: ${user.email} (id ${user.id}). Sign in at /login.`);
}

main()
  .then(() => process.exit(process.exitCode ?? 0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
