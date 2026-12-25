import type { Quote } from "./types.ts";

export function breadth(quotes: readonly Quote[]) {
  return {
    advancers: quotes.filter((q) => q.change > 0).length,
    decliners: quotes.filter((q) => q.change < 0).length,
    unchanged: quotes.filter((q) => q.change === 0).length,
  };
}

export function movers(quotes: readonly Quote[], limit = 5) {
  const byPct = [...quotes].sort((a, b) => b.changePct - a.changePct);
  return {
    gainers: byPct.filter((q) => q.changePct > 0).slice(0, limit),
    losers: byPct.filter((q) => q.changePct < 0).reverse().slice(0, limit),
    active: quotes
      .filter((q) => q.volume !== null)
      .sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0))
      .slice(0, limit),
  };
}
