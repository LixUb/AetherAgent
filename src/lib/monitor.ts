import "server-only";
import { and, eq } from "drizzle-orm";
import { conditionSchema, evaluate, isDue, jakartaDay, type Snapshot } from "./alerts";
import { llmFromEnv, startRun } from "./agent/session";
import { getDb } from "./db/client";
import * as t from "./db/schema";
import { macd, rsi } from "./market/indicators";
import { getBars, getFundamentals } from "./market/service";
import { mentions } from "./news/parse";
import { getNews } from "./news/service";

async function snapshot(symbol: string): Promise<Snapshot> {
  const [f, bars] = await Promise.all([getFundamentals(symbol), getBars(symbol)]);
  const closes = bars.data.map((b) => b.close);
  const m = macd(closes);
  return {
    price: f.data.price, changePct: f.data.changePct, asOf: new Date(f.data.asOf),
    rsi: rsi(closes).at(-1) ?? null,
    macdGap: [m.histogram.at(-2) ?? null, m.histogram.at(-1) ?? null],
  };
}

async function checkAlerts(now: Date) {
  const db = await getDb();
  const active = await db.select().from(t.alerts).where(eq(t.alerts.active, true));
  const notify = (userId: string, message: string, url: string) => db.insert(t.notifications).values({ userId, message, url });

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
      let status = "failed";
      await startRun(s.userId, { message: s.prompt }, AbortSignal.timeout(5 * 60_000), (e) => {
        if (e.type === "status") status = e.status;
      }).catch((e) => console.error("[monitor] schedule:", e));
      outcome = `Scheduled analysis ${status === "waiting_approval" ? "is waiting for your approval" : status}: ${s.prompt.slice(0, 80)}`;
    }
    await db.insert(t.notifications).values({ userId: s.userId, message: outcome, url: "/research" });
  }
}

let running = false;

export async function tick(now = new Date()) {
  if (running) return;
  running = true;
  try {
    await checkAlerts(now);
    await runSchedules(now);
  } finally {
    running = false;
  }
}
