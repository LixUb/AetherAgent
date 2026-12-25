import "server-only";
import YahooFinance from "yahoo-finance2";
import {
  barSchema, fundamentalsSchema, pointSchema, quoteSchema, statementSchema,
  type MarketProvider, type Quote, type Range,
} from "../types";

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

  async getBars(symbol) {
    // ~2 years, enough to warm up MA200.
    const period1 = new Date(Date.now() - 750 * 86_400_000);
    const result = await client.chart(`${symbol}.JK`, { period1, interval: "1d" });
    return result.quotes.flatMap((row) => {
      const bar = barSchema.safeParse(row);
      return bar.success ? [bar.data] : [];
    });
  },

  async getFundamentals(symbol) {
    const r = await client.quoteSummary(`${symbol}.JK`, {
      modules: ["price", "summaryDetail", "defaultKeyStatistics", "financialData", "assetProfile"],
    });
    const { price: p, summaryDetail: d, defaultKeyStatistics: k, financialData: f, assetProfile: a } = r;
    const currency = p?.currency ?? "IDR";
    const financialCurrency = f?.financialCurrency ?? null;
    // Per-share ratios mix currencies when statements are not in the price currency (e.g. USD).
    const comparable = financialCurrency === null || financialCurrency === currency;
    return fundamentalsSchema.parse({
      symbol,
      name: p?.longName ?? p?.shortName ?? symbol,
      sector: a?.sector ?? null,
      industry: a?.industry ?? null,
      price: p?.regularMarketPrice,
      changePct: (p?.regularMarketChangePercent ?? NaN) * 100, // fraction in this module
      volume: p?.regularMarketVolume,
      marketCap: p?.marketCap,
      high52: d?.fiftyTwoWeekHigh,
      low52: d?.fiftyTwoWeekLow,
      per: comparable ? d?.trailingPE : null,
      pbv: comparable ? k?.priceToBook : null,
      eps: comparable ? k?.trailingEps : null,
      roe: f?.returnOnEquity,
      roa: f?.returnOnAssets,
      der: typeof f?.debtToEquity === "number" ? f.debtToEquity / 100 : null, // reported in percent
      currentRatio: f?.currentRatio,
      dividendYield: d?.dividendYield,
      revenueGrowth: f?.revenueGrowth,
      earningsGrowth: f?.earningsGrowth,
      operatingCashFlow: f?.operatingCashflow,
      freeCashFlow: f?.freeCashflow,
      currency,
      financialCurrency,
      asOf: p?.regularMarketTime,
    });
  },

  async getStatements(symbol) {
    const rows = await client.fundamentalsTimeSeries(`${symbol}.JK`, {
      period1: new Date(Date.now() - 6 * 365 * 86_400_000),
      type: "annual",
      module: "all",
    });
    return rows.flatMap((row) => {
      const x = row as unknown as Record<string, unknown>;
      const s = statementSchema.safeParse({
        date: x.date,
        revenue: x.totalRevenue,
        netIncome: x.netIncome,
        totalAssets: x.totalAssets,
        equity: x.stockholdersEquity,
        totalDebt: x.totalDebt,
        operatingCashFlow: x.operatingCashFlow,
        freeCashFlow: x.freeCashFlow,
      });
      return s.success ? [s.data] : [];
    }).sort((a, b) => a.date.getTime() - b.date.getTime());
  },
};
