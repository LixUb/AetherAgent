import "server-only";
import { eq } from "drizzle-orm";
import { relay } from "./agent/relay";
import { llmFromEnv, resolveApproval, startRun } from "./agent/session";
import { describe, conditionSchema } from "./alerts";
import { getDb } from "./db/client";
import * as t from "./db/schema";
import { fmtNumber, fmtPct, fmtSigned } from "./format";
import { getFundamentals } from "./market/service";
import { mentions } from "./news/parse";
import { getNews } from "./news/service";
import { snapshot, watched } from "./monitor";
import { telegramOwner } from "./owner";
import { COMMANDS, parseCommand, send, telegram, telegramConfig } from "./telegram";
import { getAlerts, getPortfolio } from "./user-data";

interface Update {
  update_id: number;
  message?: { chat: { id: number }; text?: string };
  callback_query?: { id: string; data?: string; message?: { message_id: number; chat: { id: number } } };
}

const state = globalThis as unknown as {
  tgOffset?: number; tgQueue?: Promise<unknown>; tgConversation?: string; tgMenu?: boolean;
};

/** Model work runs one at a time, without holding up the quick commands. */
function queue(work: () => Promise<unknown>) {
  state.tgQueue = (state.tgQueue ?? Promise.resolve()).then(work)
    .catch((e) => console.error("[telegram]", e instanceof Error ? e.message : e));
}

async function portfolio(userId: string) {
  const { analysis: a, mock } = await getPortfolio(userId);
  if (!a.rows.length) return send("Portofoliomu masih kosong.");
  const num = (n: number | null) => (n === null ? "-" : fmtNumber(n));
  const lines = a.rows.map((r) => `${r.symbol}: nilai ${num(r.value)}, L/R ${num(r.pnl)} (${fmtPct(r.pnlPct)})`);
  await send([
    mock ? "DATA CONTOH, bukan harga pasar." : "Data tertunda, sumber tidak resmi.",
    "", ...lines, "",
    `Total ${num(a.value)} IDR, L/R ${num(a.pnl)} (${fmtPct(a.pnlPct)})`,
    ...(a.unpriced ? [`${a.unpriced} saham tanpa harga, tidak dihitung.`] : []),
  ].join("\n"));
}

async function alertList(userId: string) {
  const lines = (await getAlerts(userId)).map((x) => {
    const c = conditionSchema.safeParse(x.condition);
    return `${x.active ? "aktif" : "mati"}  ${x.symbol}: ${c.success ? describe(c.data) : "tidak valid"}`;
  });
  await send(lines.length ? lines.join("\n") : "Belum ada alert.");
}

async function newsFor(input: string) {
  const symbol = input.toUpperCase();
  if (!/^[A-Z]{4}$/.test(symbol)) return send("Contoh: /berita BBCA");
  const [news, name] = await Promise.all([getNews(), getFundamentals(symbol).then((f) => f.data.name, () => symbol)]);
  const found = news.items.filter((n) => mentions(n, symbol, name)).slice(0, 5);
  await send(found.length
    ? found.map((n) => `${n.title} (${n.source})\n${n.url}`).join("\n\n")
    : `Tidak ada berita yang menyebut ${symbol} di sumber yang dipantau saat ini.`);
}

/** A free-form question, continuing the same conversation until /baru. */
async function ask(userId: string, message: string) {
  if (!llmFromEnv()) return send("Model AI belum diatur di .env.local.");
  await send("Sedang saya periksa...");
  const out = relay("AetherAgent");
  try {
    await startRun(userId, { message: message.slice(0, 2000), conversationId: state.tgConversation },
      AbortSignal.timeout(5 * 60_000), out.on);
  } catch (e) {
    state.tgConversation = undefined; // the conversation may have been deleted
    return send(`Gagal: ${e instanceof Error ? e.message.slice(0, 300) : e}`);
  }
  state.tgConversation = out.conversationId;
  await out.flush();
}

async function status(userId: string) {
  const list = [...(await watched(userId)).keys()];
  if (!list.length) return send("Watchlist dan portofoliomu masih kosong.");
  const lines = await Promise.all(list.map(async (symbol) => {
    try {
      const s = await snapshot(symbol);
      return `${symbol} ${fmtNumber(s.price)} (${fmtSigned(s.changePct)}%), RSI ${s.rsi?.toFixed(0) ?? "-"}`;
    } catch {
      return `${symbol}: data tidak tersedia`;
    }
  }));
  await send(`Data tertunda, sumber tidak resmi.\n\n${lines.join("\n")}`);
}

async function decideApproval(userId: string, executionId: string, approved: boolean) {
  const db = await getDb();
  const [row] = await db.select({ taskId: t.toolExecutions.taskId }).from(t.toolExecutions)
    .where(eq(t.toolExecutions.id, executionId));
  const out = relay(approved ? "Disetujui." : "Ditolak.");
  try {
    if (!row) throw new Error("No pending approval found");
    // resolveApproval checks that the task belongs to this user and is still pending.
    await resolveApproval(userId, { taskId: row.taskId, executionId, approved }, AbortSignal.timeout(5 * 60_000), out.on);
  } catch (e) {
    return send(`Tidak bisa diproses: ${e instanceof Error ? e.message : e}`);
  }
  await out.flush();
}

async function handle(update: Update) {
  const config = telegramConfig()!;
  const query = update.callback_query;
  const chat = query?.message?.chat.id ?? update.message?.chat.id;
  // Anyone can message a bot. Only the configured chat is listened to.
  if (String(chat) !== config.chatId) return;
  const userId = await telegramOwner();
  if (!userId) return send("Akun belum jelas. Isi TELEGRAM_USER_EMAIL di .env.local dengan email akunmu.");

  if (query) {
    await telegram(config.token, "answerCallbackQuery", { callback_query_id: query.id }).catch(() => {});
    const match = /^([yn]):([0-9a-f-]{36})$/.exec(query.data ?? "");
    if (!match) return;
    await telegram(config.token, "editMessageReplyMarkup", { chat_id: chat, message_id: query.message!.message_id }).catch(() => {});
    return queue(() => decideApproval(userId, match[2], match[1] === "y"));
  }
  const text = update.message?.text?.trim();
  if (!text) return;
  const command = parseCommand(text);
  if (!command) return queue(() => ask(userId, text));
  const [name, argument] = command;
  if (name === "cek") return status(userId);
  if (name === "porto") return portfolio(userId);
  if (name === "alert") return alertList(userId);
  if (name === "berita") return newsFor(argument);
  if (name === "baru") {
    state.tgConversation = undefined;
    return send("Percakapan baru dimulai.");
  }
  return send(`${COMMANDS.map((c) => `/${c.command} - ${c.description}`).join("\n")}\n\nAtau ketik pertanyaan biasa untuk bertanya ke AI.`);
}

/** One long poll. Returns false when Telegram is not configured. */
export async function poll() {
  const config = telegramConfig();
  if (!config) return false;
  if (!state.tgMenu) {
    await telegram(config.token, "setMyCommands", { commands: COMMANDS });
    state.tgMenu = true;
  }
  const updates = await telegram<Update[]>(config.token, "getUpdates", {
    offset: state.tgOffset, timeout: 25, allowed_updates: ["message", "callback_query"],
  });
  for (const update of updates) {
    state.tgOffset = update.update_id + 1;
    await handle(update).catch((e) => console.error("[telegram]", e instanceof Error ? e.message : e));
  }
  return true;
}
