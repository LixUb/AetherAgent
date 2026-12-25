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
};
