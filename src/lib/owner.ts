import "server-only";
import { isNotNull } from "drizzle-orm";
import { getDb } from "./db/client";
import { users } from "./db/schema";

/** The one account that the Telegram chat belongs to. */
export async function telegramOwner(): Promise<string | null> {
  const rows = await (await getDb()).select({ id: users.id, email: users.email }).from(users).where(isNotNull(users.passwordHash));
  const email = process.env.TELEGRAM_USER_EMAIL?.trim().toLowerCase();
  if (email) return rows.find((u) => u.email.toLowerCase() === email)?.id ?? null;
  // With several accounts, never guess whose portfolio to send.
  return rows.length === 1 ? rows[0].id : null;
}
