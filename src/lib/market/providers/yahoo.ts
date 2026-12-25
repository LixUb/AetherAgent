import "server-only";
import YahooFinance from "yahoo-finance2";
import { pointSchema, quoteSchema, type MarketProvider, type Quote, type Range } from "../types";

const client = new YahooFinance({ suppressNotices: ["yahooSurvey"] });
const INDEX = "^JKSE";
const DAYS: Record<Range, number> = { "1M": 31, "3M": 92, "6M": 183, "1Y": 366, "5Y": 1827 };

interface RawQuote {
  symbol?: string;
  longName?: string;
  shortName?: string;
  regularMarketPrice?: number;
  regularMarketChange?: number;
  regularMarketChangePercent?: number;
  regularMarketVolume?: number;
  regularMarketTime?: Date;
}

/** Returns null when required fields are missing or invalid. */
function toQuote(input: object): Quote | null {
  const raw = input as RawQuote; // untrusted shape, validated below
  const parsed = quoteSchema.safeParse({
    symbol: raw.symbol?.replace(/\.JK$/, ""),
    name: raw.longName ?? raw.shortName ?? raw.symbol,
    price: raw.regularMarketPrice,
    change: raw.regularMarketChange,
    changePct: raw.regularMarketChangePercent,
    volume: raw.regularMarketVolume ?? null,
    asOf: raw.regularMarketTime,
  });
  return parsed.success ? parsed.data : null;
}

export const yahooProvider: MarketProvider = {
  source: "Yahoo Finance (unofficial API)",
  freshness: "delayed",

  async getIndex() {
    const quote = toQuote(await client.quote(INDEX));
    if (!quote) throw new Error("IHSG quote is incomplete");
    return quote;
  },

  async getIndexHistory(range) {
    const period1 = new Date(Date.now() - DAYS[range] * 86_400_000);
    const result = await client.chart(INDEX, { period1, interval: range === "5Y" ? "1wk" : "1d" });
    return result.quotes.flatMap((row) => {
      const point = pointSchema.safeParse({ date: row.date, close: row.close });
      return point.success ? [point.data] : [];
    });
  },

  async getQuotes(symbols) {
    const raw = await client.quote(symbols.map((s) => `${s}.JK`));
    return raw.flatMap((r) => toQuote(r) ?? []);
  },
};
