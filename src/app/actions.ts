"use server";

import { refresh } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { conditionSchema } from "@/lib/alerts";
import { requireUser } from "@/lib/auth/session";
import { LOT } from "@/lib/portfolio";
import * as data from "@/lib/user-data";

const symbol = z.string().trim().toUpperCase().regex(/^[A-Z]{4}$/);
const id = z.uuid();
const name = z.string().trim().min(1).max(60);

/** Every action authenticates and validates; bad input redirects back with a message. */
async function run<T>(path: string, form: FormData, schema: z.ZodType<T>, work: (userId: string, input: T) => Promise<void>) {
  const user = await requireUser();
  const input = schema.safeParse(Object.fromEntries(form));
  if (!input.success) redirect(`${path}?error=${encodeURIComponent("Check the values you entered.")}`);
  try {
    await work(user.id, input.data);
  } catch (e) {
    unstable_rethrow(e); // let redirect() through
    console.error("[action]", e);
    const message = e instanceof Error && /^Limit|not found/i.test(e.message) ? e.message : "That did not work. Try again.";
    redirect(`${path}?error=${encodeURIComponent(message)}`);
  }
  refresh();
}

export async function addList(form: FormData) {
  await run("/watchlists", form, z.object({ name }), (u, i) => data.createWatchlist(u, i.name));
}
export async function removeList(form: FormData) {
  await run("/watchlists", form, z.object({ id }), (u, i) => data.deleteWatchlist(u, i.id));
}
export async function addItem(form: FormData) {
  await run("/watchlists", form, z.object({ id, symbol }), (u, i) => data.addToWatchlist(u, i.id, i.symbol));
}
export async function removeItem(form: FormData) {
  await run("/watchlists", form, z.object({ id, symbol }), (u, i) => data.removeFromWatchlist(u, i.id, i.symbol));
}
export async function saveHolding(form: FormData) {
  const schema = z.object({ symbol, lots: z.coerce.number().int().positive().max(1e8), price: z.coerce.number().positive().max(1e9) });
  await run("/portfolio", form, schema, (u, i) => data.setHolding(u, i.symbol, i.lots * LOT, i.price));
}
export async function removeHolding(form: FormData) {
  await run("/portfolio", form, z.object({ id }), (u, i) => data.deleteHolding(u, i.id));
}
export async function addAlert(form: FormData) {
  const schema = z.object({ symbol, type: z.string(), value: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().optional()) })
    .transform((v): { symbol: string; condition: unknown } => ({ symbol: v.symbol, condition: { type: v.type, value: v.value } }))
    .pipe(z.object({ symbol, condition: conditionSchema }));
  await run("/alerts", form, schema, (u, i) => data.createAlert(u, i.symbol, i.condition));
}
export async function toggleAlert(form: FormData) {
  await run("/alerts", form, z.object({ id, active: z.enum(["true", "false"]) }), (u, i) => data.setAlertActive(u, i.id, i.active === "true"));
}
export async function removeAlert(form: FormData) {
  await run("/alerts", form, z.object({ id }), (u, i) => data.deleteAlert(u, i.id));
}
export async function addSchedule(form: FormData) {
  const schema = z.object({ prompt: z.string().trim().min(5).max(1000), time: z.iso.time({ precision: -1 }), weekdaysOnly: z.string().optional() });
  await run("/alerts", form, schema, async (u, i) => {
    if ((await data.getSchedules(u)).length >= data.MAX_SCHEDULES) redirect("/alerts?error=Schedule%20limit%20reached.");
    await data.createSchedule(u, { prompt: i.prompt, time: i.time, weekdaysOnly: i.weekdaysOnly === "on" });
  });
}
export async function removeSchedule(form: FormData) {
  await run("/alerts", form, z.object({ id }), (u, i) => data.deleteSchedule(u, i.id));
}
export async function readAll() {
  await data.markAllRead((await requireUser()).id);
  refresh();
}
export async function removeReport(form: FormData) {
  await run("/research", form, z.object({ id }), (u, i) => data.deleteReport(u, i.id));
}
