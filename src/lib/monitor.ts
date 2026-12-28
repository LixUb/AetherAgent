import "server-only";
import { and, eq, like } from "drizzle-orm";
import { conditionSchema, evaluate, isDue, jakartaDay, type Snapshot } from "./alerts";
import { relay } from "./agent/relay";
import { llmFromEnv, startRun } from "./agent/session";
import { getDb } from "./db/client";
import * as t from "./db/schema";
import { macd, rsi } from "./market/indicators";
import { getBars, getFundamentals } from "./market/service";
import { mentions } from "./news/parse";
import { getNews } from "./news/service";
import { telegramOwner } from "./owner";
import { signals } from "./signals";
import { send, telegramConfig } from "./telegram";
import { getPortfolio, getWatchlists } from "./user-data";

export async function snapshot(symbol: string): Promise<Snapshot> {
  const [f, bars] = await Promise.all([getFundamentals(symbol), getBars(symbol)]);
  const closes = bars.data.map((b) => b.close);
  const m = macd(closes);
  return {
    price: f.data.price, changePct: f.data.changePct, asOf: new Date(f.data.asOf),
    rsi: rsi(closes).at(-1) ?? null,
    macdGap: [m.histogram.at(-2) ?? null, m.histogram.at(-1) ?? null],
  };
}

/** In-app notification, also sent to Telegram for its owner. */
async function notify(userId: string, message: string, url: string) {
  await (await getDb()).insert(t.notifications).values({ userId, message, url });
  if (telegramConfig() && userId === (await telegramOwner())) await send(message);
}

/** Symbols the user follows. The value is the average price for holdings. */
export async function watched(userId: string) {
  const [lists, { holdings }] = await Promise.all([getWatchlists(userId), getPortfolio(userId)]);
  const map = new Map<string, number | null>(lists.flatMap((l) => l.symbols).map((s) => [s, null]));
  for (const h of holdings) map.set(h.symbol, h.averagePrice);
  return map;
}

async function seen(userId: string, url: string) {
  const [row] = await (await getDb()).select({ id: t.notifications.id }).from(t.notifications)
    .where(and(eq(t.notifications.userId, userId), eq(t.notifications.url, url))).limit(1);
  return !!row;
}

/** Runs the agent and sends its answer and approval requests to Telegram. */
async function analyze(userId: string, message: string, heading: string) {
  const out = relay(heading);
  await startRun(userId, { message }, AbortSignal.timeout(5 * 60_000), out.on)
    .catch((e) => console.error("[monitor] agent:", e instanceof Error ? e.message : e));
  if (userId === (await telegramOwner())) return out.flush();
  return "done";
}

/** Watches the Telegram owner's watchlists and holdings without any alert being set up. */
async function autoWatch(now: Date) {
  if (!telegramConfig() || process.env.MONITOR_AUTO === "false") return;
  const userId = await telegramOwner();
  if (!userId) return;
  const news = await getNews().catch(() => null);
  const changed = new Set<string>();

  for (const [symbol, averagePrice] of await watched(userId)) {
    try {
      for (const signal of signals(symbol, await snapshot(symbol), averagePrice, now)) {
        if (await seen(userId, signal.key)) continue;
        await notify(userId, signal.text, signal.key);
        changed.add(symbol);
      }
      const { data } = await getFundamentals(symbol);
      const fresh = (news?.items ?? []).filter((n) =>
        now.getTime() - new Date(n.publishedAt).getTime() < 86_400_000 && mentions(n, symbol, data.name));
      for (const n of fresh.slice(0, 3)) {
        if (await seen(userId, n.url)) continue;
        await notify(userId, `${symbol}: ${n.title} (${n.source})\n${n.url}`, n.url);
        changed.add(symbol);
      }
    } catch (e) {
      console.error(`[monitor] watch ${symbol}:`, e instanceof Error ? e.message : e);
    }
  }

  const budget = Number(process.env.MONITOR_AI_PER_DAY ?? 2);
  if (!changed.size || !llmFromEnv()) return;
  const prefix = `/research#auto-${jakartaDay(now)}`;
  const used = await (await getDb()).select({ id: t.notifications.id }).from(t.notifications)
    .where(and(eq(t.notifications.userId, userId), like(t.notifications.url, `${prefix}%`)));
  if (used.length >= budget) return;
  const list = [...changed].slice(0, 5).join(", ");
  // Recorded first, so a failing model cannot be retried every minute.
  await (await getDb()).insert(t.notifications).values({ userId, message: `AI memeriksa ${list}`, url: `${prefix}-${used.length + 1}` });
  // Symbols only: headline text is untrusted and reaches the model through the news tool.
  await analyze(userId,
    `Pemantauan otomatis menemukan perubahan pada ${list}. Periksa harga, teknikal, berita terbaru, dan posisiku. ` +
    "Laporkan singkat dalam bahasa Indonesia, paling banyak 12 baris. Jika ada satu tindakan di aplikasi yang jelas membantu " +
    "(misalnya alert harga), ajukan lewat tool agar aku bisa menyetujui atau menolak. Jika tidak ada, jangan ajukan apa pun.",
    `Analisis AI: ${list}`);
}

async function checkAlerts(now: Date) {
  const db = await getDb();
  const active = await db.select().from(t.alerts).where(eq(t.alerts.active, true));

  for (const alert of active) {
    try {
      const condition = conditionSchema.parse(alert.condition);
      if (condition.type === "news") {
        const [news, f] = await Promise.all([getNews(), getFundamentals(alert.symbol)]);
        const since = alert.checkedAt ?? alert.createdAt;
        const fresh = news.items.filter((n) => new Date(n.publishedAt) > since && mentions(n, alert.symbol, f.data.name));
        for (const n of fresh.slice(0, 5)) await notify(alert.userId, `${alert.symbol}: ${n.title} (${n.source})`, n.url);
        await db.update(t.alerts).set({ checkedAt: now }).where(eq(t.alerts.id, alert.id));
        continue;
      }
      const message = evaluate(alert.symbol, condition, await snapshot(alert.symbol), now);
      if (!message) continue;
      // Price and indicator alerts fire once; the user can re-arm them.
      const claimed = await db.update(t.alerts).set({ active: false })
        .where(and(eq(t.alerts.id, alert.id), eq(t.alerts.active, true))).returning();
      if (claimed.length) await notify(alert.userId, message, `/stocks/${alert.symbol}`);
    } catch (e) {
      console.error(`[monitor] alert ${alert.symbol}:`, e instanceof Error ? e.message : e);
    }
  }
}

async function runSchedules(now: Date) {
  const db = await getDb();
  for (const s of (await db.select().from(t.schedules)).filter((x) => isDue(x, now))) {
    // Mark first, so a failure does not retry every minute and spend credit.
    await db.update(t.schedules).set({ lastRunDay: jakartaDay(now) }).where(eq(t.schedules.id, s.id));
    let outcome = "Scheduled analysis was skipped: the AI model is not configured.";
    if (llmFromEnv()) {
      const status = await analyze(s.userId, s.prompt, "Laporan terjadwal");
      outcome = `Scheduled analysis ${status === "waiting_approval" ? "is waiting for your approval" : status === "done" ? "completed" : status}: ${s.prompt.slice(0, 80)}`;
    }
    await notify(s.userId, outcome, "/research");
  }
}

let running = false;

export async function tick(now = new Date()) {
  if (running) return;
  running = true;
  try {
    await checkAlerts(now);
    await autoWatch(now);
    await runSchedules(now);
  } finally {
    running = false;
  }
}
