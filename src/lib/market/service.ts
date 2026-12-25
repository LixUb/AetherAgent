import "server-only";
import { cacheLife } from "next/cache";
import { env } from "../env";
import { mockProvider } from "./providers/mock";
import { yahooProvider } from "./providers/yahoo";
import type { Range, Sourced } from "./types";
import { TRACKED_SYMBOLS } from "./universe";

// No silent fallback: if the real provider fails, the UI shows an error.
const provider = env.MARKET_DATA_PROVIDER === "mock" ? mockProvider : yahooProvider;

function wrap<T>(data: T): Sourced<T> {
  return { data, source: provider.source, freshness: provider.freshness, fetchedAt: new Date() };
}

// Cached for about a minute to stay within the provider's rate limits.
export async function getIndex() {
  "use cache";
  cacheLife("minutes");
  return wrap(await provider.getIndex());
}

export async function getIndexHistory(range: Range) {
  "use cache";
  cacheLife("minutes");
  return wrap(await provider.getIndexHistory(range));
}

export async function getTrackedQuotes() {
  "use cache";
  cacheLife("minutes");
  return wrap(await provider.getQuotes(TRACKED_SYMBOLS));
}

export async function getBars(symbol: string) {
  "use cache";
  cacheLife("minutes");
  return wrap(await provider.getBars(symbol));
}

export async function getFundamentals(symbol: string) {
  "use cache";
  cacheLife("hours");
  return wrap(await provider.getFundamentals(symbol));
}

export async function getStatements(symbol: string) {
  "use cache";
  cacheLife("days");
  return wrap(await provider.getStatements(symbol));
}
