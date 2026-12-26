import "server-only";
import { and, count, desc, eq } from "drizzle-orm";
import { isDue, jakartaDay, type Condition } from "./alerts";
import { attempt } from "./attempt";
import { getDb } from "./db/client";
import * as t from "./db/schema";
import { getFundamentals } from "./market/service";
import { analyzePortfolio, type Market } from "./portfolio";

/** Every function takes the signed-in user's id and only touches that user's rows. */

async function ensureStock(symbol: string) {
  await (await getDb()).insert(t.stocks).values({ symbol, name: symbol }).onConflictDoNothing();
}

async function ownsList(userId: string, id: string) {
  const [row] = await (await getDb()).select({ id: t.watchlists.id }).from(t.watchlists)
    .where(and(eq(t.watchlists.id, id), eq(t.watchlists.userId, userId)));
  if (!row) throw new Error("Watchlist not found");
}

export async function getWatchlists(userId: string) {
  const db = await getDb();
  const rows = await db.select({ id: t.watchlists.id, name: t.watchlists.name, symbol: t.watchlistItems.symbol })
    .from(t.watchlists)
    .leftJoin(t.watchlistItems, eq(t.watchlistItems.watchlistId, t.watchlists.id))
    .where(eq(t.watchlists.userId, userId))
    .orderBy(desc(t.watchlists.createdAt), t.watchlistItems.symbol);
  const lists = new Map<string, { id: string; name: string; symbols: string[] }>();
  for (const r of rows) {
    const list = lists.get(r.id) ?? { id: r.id, name: r.name, symbols: [] };
    if (r.symbol) list.symbols.push(r.symbol);
    lists.set(r.id, list);
  }
  return [...lists.values()];
}

export async function createWatchlist(userId: string, name: string, symbols: string[] = []) {
  await underLimit(t.watchlists, userId, MAX_WATCHLISTS);
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [list] = await tx.insert(t.watchlists).values({ userId, name }).returning();
    if (!symbols.length) return;
    await tx.insert(t.stocks).values(symbols.map((s) => ({ symbol: s, name: s }))).onConflictDoNothing();
    await tx.insert(t.watchlistItems).values(symbols.map((symbol) => ({ watchlistId: list.id, symbol })));
  });
}

export async function deleteWatchlist(userId: string, id: string) {
  await (await getDb()).delete(t.watchlists).where(and(eq(t.watchlists.id, id), eq(t.watchlists.userId, userId)));
}

export async function addToWatchlist(userId: string, watchlistId: string, symbol: string) {
  await ownsList(userId, watchlistId);
  await ensureStock(symbol);
  await (await getDb()).insert(t.watchlistItems).values({ watchlistId, symbol }).onConflictDoNothing();
}

export async function removeFromWatchlist(userId: string, watchlistId: string, symbol: string) {
  await ownsList(userId, watchlistId);
  await (await getDb()).delete(t.watchlistItems)
    .where(and(eq(t.watchlistItems.watchlistId, watchlistId), eq(t.watchlistItems.symbol, symbol)));
}

export async function setHolding(userId: string, symbol: string, shares: number, averagePrice: number) {
  await ensureStock(symbol);
  const values = { shares, averagePrice: String(averagePrice) };
  await (await getDb()).insert(t.holdings).values({ userId, symbol, ...values })
    .onConflictDoUpdate({ target: [t.holdings.userId, t.holdings.symbol], set: values });
}

export async function deleteHolding(userId: string, id: string) {
  await (await getDb()).delete(t.holdings).where(and(eq(t.holdings.id, id), eq(t.holdings.userId, userId)));
}

export async function getPortfolio(userId: string) {
  const rows = await (await getDb()).select().from(t.holdings).where(eq(t.holdings.userId, userId)).orderBy(t.holdings.symbol);
  const market = new Map<string, Market>();
  let mock = false;
  let source = "";
  await Promise.all(rows.map(async (h) => {
    const f = await attempt(() => getFundamentals(h.symbol));
    if (!f) return;
    market.set(h.symbol, f.data);
    mock ||= f.freshness === "mock";
    source = f.source;
  }));
  const holdings = rows.map((h) => ({ id: h.id, symbol: h.symbol, shares: h.shares, averagePrice: Number(h.averagePrice) }));
  return { holdings, analysis: analyzePortfolio(holdings, market), mock, source };
}

export async function getAlerts(userId: string) {
  return (await getDb()).select().from(t.alerts).where(eq(t.alerts.userId, userId)).orderBy(desc(t.alerts.createdAt));
}

export async function createAlert(userId: string, symbol: string, condition: Condition) {
  await underLimit(t.alerts, userId, MAX_ALERTS);
  await ensureStock(symbol);
  await (await getDb()).insert(t.alerts).values({ userId, symbol, condition, checkedAt: new Date() });
}

export async function setAlertActive(userId: string, id: string, active: boolean) {
  await (await getDb()).update(t.alerts).set({ active, checkedAt: new Date() })
    .where(and(eq(t.alerts.id, id), eq(t.alerts.userId, userId)));
}

export async function deleteAlert(userId: string, id: string) {
  await (await getDb()).delete(t.alerts).where(and(eq(t.alerts.id, id), eq(t.alerts.userId, userId)));
}

export const MAX_SCHEDULES = 5;
const MAX_ALERTS = 50;
const MAX_WATCHLISTS = 20;

async function underLimit(table: typeof t.alerts | typeof t.watchlists, userId: string, max: number) {
  const [{ n }] = await (await getDb()).select({ n: count() }).from(table).where(eq(table.userId, userId));
  if (n >= max) throw new Error(`Limit of ${max} reached. Delete one first.`);
}

export async function getSchedules(userId: string) {
  return (await getDb()).select().from(t.schedules).where(eq(t.schedules.userId, userId)).orderBy(t.schedules.time);
}

export async function createSchedule(userId: string, input: { prompt: string; time: string; weekdaysOnly: boolean }) {
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(t.schedules).where(eq(t.schedules.userId, userId));
  if (n >= MAX_SCHEDULES) throw new Error(`You can have at most ${MAX_SCHEDULES} schedules`);
  const now = new Date();
  // If today's time has passed, start tomorrow instead of running immediately.
  const lastRunDay = isDue({ ...input, lastRunDay: null }, now) ? jakartaDay(now) : null;
  await db.insert(t.schedules).values({ userId, ...input, lastRunDay });
}

export async function deleteSchedule(userId: string, id: string) {
  await (await getDb()).delete(t.schedules).where(and(eq(t.schedules.id, id), eq(t.schedules.userId, userId)));
}

export async function getNotifications(userId: string) {
  return (await getDb()).select().from(t.notifications).where(eq(t.notifications.userId, userId))
    .orderBy(desc(t.notifications.createdAt)).limit(50);
}

export async function unreadCount(userId: string) {
  const [{ n }] = await (await getDb()).select({ n: count() }).from(t.notifications)
    .where(and(eq(t.notifications.userId, userId), eq(t.notifications.read, false)));
  return n;
}

export async function markAllRead(userId: string) {
  await (await getDb()).update(t.notifications).set({ read: true }).where(eq(t.notifications.userId, userId));
}

export async function deleteReport(userId: string, id: string) {
  await (await getDb()).delete(t.reports).where(and(eq(t.reports.id, id), eq(t.reports.userId, userId)));
}
