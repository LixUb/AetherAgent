// Shows the chat id of whoever messaged your bot: npm run telegram:id
import { telegram } from "../src/lib/telegram";

async function main() {
  try {
    process.loadEnvFile(".env.local");
  } catch {}
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("Set TELEGRAM_BOT_TOKEN in .env.local");
  const updates = await telegram<{ message?: { chat: { id: number; first_name?: string } } }[]>(token, "getUpdates");
  const chats = new Map(updates.flatMap((u) => (u.message ? [[u.message.chat.id, u.message.chat.first_name]] : [])));
  if (!chats.size) console.log("No messages yet. Send any message to your bot in Telegram, then run this again.");
  for (const [id, name] of chats) console.log(`TELEGRAM_CHAT_ID=${id}   (${name})`);
}

main().catch((e) => {
  process.exitCode = 1;
  console.log("FAIL", e instanceof Error ? e.message : e);
});
