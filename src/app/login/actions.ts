"use server";

import { eq, isNotNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

const credentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8).max(200),
});
const failures = new Map<string, number[]>();
let registering = false;
// Compared against when the email is unknown, so timing does not reveal which emails exist.
const DECOY = `${"0".repeat(32)}:${"0".repeat(128)}`;
const fail = (message: string): never => redirect(`/login?error=${encodeURIComponent(message)}`);

export async function login(form: FormData) {
  const input = credentials.safeParse(Object.fromEntries(form));
  if (!input.success) return fail("Enter a valid email and a password of at least 8 characters.");
  const { email, password } = input.data;
  const recent = (failures.get(email) ?? []).filter((t) => t > Date.now() - 15 * 60_000);
  if (recent.length >= 5) return fail("Too many attempts. Wait 15 minutes.");
  const [user] = await (await getDb()).select().from(users).where(eq(users.email, email));
  const valid = await verifyPassword(password, user?.passwordHash ?? DECOY);
  if (!user?.passwordHash || !valid) {
    failures.set(email, [...recent, Date.now()]);
    return fail("Wrong email or password.");
  }
  failures.delete(email);
  await createSession(user.id);
  redirect("/portfolio");
}

export async function register(form: FormData) {
  // One at a time, so two first registrations cannot both pass the "no accounts yet" check.
  if (registering) return fail("Another registration is in progress. Try again.");
  registering = true;
  try {
    await createAccount(form);
  } finally {
    registering = false;
  }
}

async function createAccount(form: FormData) {
  const input = credentials.safeParse(Object.fromEntries(form));
  if (!input.success) return fail("Enter a valid email and a password of at least 8 characters.");
  const db = await getDb();
  const existing = await db.select({ id: users.id }).from(users).where(isNotNull(users.passwordHash)).limit(1);
  if (existing.length && process.env.ALLOW_REGISTRATION !== "true") {
    return fail("Registration is closed. Set ALLOW_REGISTRATION=true to add accounts.");
  }
  const { email } = input.data;
  const passwordHash = await hashPassword(input.data.password);
  // The first account takes over data created before accounts existed.
  let [user] = existing.length
    ? []
    : await db.update(users).set({ email, passwordHash }).where(eq(users.email, "local@aetheragent")).returning();
  if (!user) [user] = await db.insert(users).values({ email, passwordHash }).onConflictDoNothing().returning();
  if (!user) return fail("That email is already registered.");
  await createSession(user.id);
  redirect("/portfolio");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
