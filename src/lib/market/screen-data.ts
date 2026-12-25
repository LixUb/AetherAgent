import "server-only";
import { attempt } from "../attempt";
import { technicalSnapshot } from "./indicators";
import type { ScreenRow } from "./screener";
import { getBars, getFundamentals } from "./service";

/** Loads a few symbols at a time to stay within rate limits. Failed symbols are skipped. */
export async function loadRows(symbols: readonly string[]) {
  const rows: (ScreenRow & { source: string; mock: boolean; fetchedAt: Date })[] = [];
  for (let i = 0; i < symbols.length; i += 6) {
    const batch = await Promise.all(
      symbols.slice(i, i + 6).map(async (symbol) => {
        const [f, bars] = await Promise.all([
          attempt(() => getFundamentals(symbol)),
          attempt(() => getBars(symbol)),
        ]);
        if (!f) return null;
        return {
          fundamentals: f.data,
          technicals: bars?.data.length ? technicalSnapshot(bars.data.map((b) => b.close)) : null,
          source: f.source,
          mock: f.freshness === "mock",
          fetchedAt: f.fetchedAt,
        };
      }),
    );
    rows.push(...batch.filter((r) => r !== null));
  }
  return rows;
}
