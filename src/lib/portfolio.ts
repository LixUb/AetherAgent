export const LOT = 100;

export interface Holding { symbol: string; shares: number; averagePrice: number }
export interface Market { price: number; sector: string | null }

/** Holdings without a price are listed but left out of totals and weights. */
export function analyzePortfolio(holdings: readonly Holding[], market: ReadonlyMap<string, Market>) {
  const rows = holdings.map((h) => {
    const m = market.get(h.symbol);
    const cost = h.shares * h.averagePrice;
    const value = m ? h.shares * m.price : null;
    return {
      ...h, price: m?.price ?? null, sector: m?.sector ?? "Unknown", cost, value,
      pnl: value === null ? null : value - cost,
      pnlPct: value === null ? null : value / cost - 1,
      weight: null as number | null,
    };
  });
  const priced = rows.filter((r) => r.value !== null);
  const value = priced.reduce((a, r) => a + r.value!, 0);
  const cost = priced.reduce((a, r) => a + r.cost, 0);
  const sectors = new Map<string, number>();
  for (const r of priced) {
    r.weight = r.value! / value;
    sectors.set(r.sector, (sectors.get(r.sector) ?? 0) + r.weight);
  }
  const bySector = [...sectors].sort((a, b) => b[1] - a[1]);
  const warnings = [
    ...priced.filter((r) => r.weight! > 0.25).map((r) => `${r.symbol} is ${Math.round(r.weight! * 100)}% of the portfolio (above 25%).`),
    ...bySector.filter(([s, w]) => w > 0.4 && s !== "Unknown").map(([s, w]) => `${s} is ${Math.round(w * 100)}% of the portfolio (above 40%).`),
  ];
  return {
    rows, value, cost, pnl: value - cost, pnlPct: cost ? value / cost - 1 : null,
    sectors: bySector, warnings, unpriced: rows.length - priced.length,
  };
}
