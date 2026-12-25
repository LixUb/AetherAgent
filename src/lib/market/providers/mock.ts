import "server-only";
import type { MarketProvider, Quote, Range } from "../types";

// SYNTHETIC DATA for offline UI development. Values are arbitrary and unrelated
// to real prices. The UI shows a warning whenever this provider is active.
const AS_OF = new Date("2000-01-03T09:00:00Z");
const POINTS: Record<Range, number> = { "1M": 22, "3M": 64, "6M": 128, "1Y": 250, "5Y": 260 };

function synthetic(symbol: string, i: number): Quote {
  const price = 1000 + i * 100;
  const changePct = ((i * 7) % 11) - 5;
  return {
    symbol,
    name: `Sample company ${i + 1}`,
    price,
    change: (price * changePct) / 100,
    changePct,
    volume: ((i * 13) % 24) * 1_000_000 + 500_000,
    asOf: AS_OF,
  };
}

export const mockProvider: MarketProvider = {
  source: "Mock data (synthetic)",
  freshness: "mock",
  async getIndex() {
    return { ...synthetic("MOCK", 0), name: "Mock index", price: 1000, change: 5, changePct: 0.5 };
  },
  async getIndexHistory(range) {
    return Array.from({ length: POINTS[range] }, (_, i) => ({
      date: new Date(AS_OF.getTime() - (POINTS[range] - i) * 86_400_000),
      close: 1000 + Math.sin(i / 9) * 60 + i / 3,
    }));
  },
  async getQuotes(symbols) {
    return symbols.map(synthetic);
  },
  async getBars(symbol) {
    const seed = [...symbol].reduce((a, c) => a + c.charCodeAt(0), 0);
    const price = (i: number) => 1000 + Math.sin((i + seed) / 17) * 150 + Math.sin((i + seed) / 5) * 40 + i / 4;
    return Array.from({ length: 500 }, (_, i) => {
      const open = price(i - 1);
      const close = price(i);
      return {
        date: new Date(AS_OF.getTime() - (500 - i) * 86_400_000),
        open, close, high: Math.max(open, close) + 12, low: Math.min(open, close) - 12,
        volume: 1_000_000 + ((i * seed) % 97) * 50_000,
      };
    });
  },
  async getFundamentals(symbol) {
    const i = [...symbol].reduce((a, c) => a + c.charCodeAt(0), 0) % 24;
    const q = synthetic(symbol, i);
    return {
      symbol, name: `Sample company ${symbol}`, sector: `Sample sector ${(i % 3) + 1}`,
      industry: `Sample industry ${(i % 6) + 1}`, price: q.price, changePct: q.changePct,
      volume: q.volume, marketCap: (i + 1) * 1e13, high52: q.price * 1.2, low52: q.price * 0.8,
      per: 5 + i, pbv: 0.5 + i / 8, eps: q.price / (5 + i), roe: (i % 10) / 40, roa: (i % 10) / 120,
      der: i % 4 === 0 ? null : i / 12, currentRatio: i % 4 === 0 ? null : 1 + i / 20,
      dividendYield: (i % 6) / 100, revenueGrowth: ((i % 9) - 3) / 50, earningsGrowth: ((i % 7) - 3) / 30,
      operatingCashFlow: (i + 1) * 1e11, freeCashFlow: (i - 3) * 1e11,
      currency: "IDR", financialCurrency: "IDR", asOf: AS_OF,
    };
  },
  async getStatements() {
    return [1996, 1997, 1998, 1999].map((year, i) => ({
      date: new Date(Date.UTC(year, 11, 31)), revenue: (10 + i) * 1e12, netIncome: (2 + i / 2) * 1e12,
      totalAssets: (50 + i * 3) * 1e12, equity: (20 + i) * 1e12, totalDebt: 8e12,
      operatingCashFlow: (3 + i / 3) * 1e12, freeCashFlow: (1 + i / 4) * 1e12,
    }));
  },
};
