// Verifies the real data sources from your machine: npm run check:live
import { technicalSnapshot } from "../src/lib/market/indicators";
import { statementRows, yahooProvider as y } from "../src/lib/market/providers/yahoo";
import { TRACKED_SYMBOLS } from "../src/lib/market/universe";
import { fetchFeed, FEED_LIST } from "../src/lib/news/service";

async function check(label: string, run: () => Promise<unknown>) {
  try {
    console.log("OK  ", label, JSON.stringify(await run()));
  } catch (e) {
    process.exitCode = 1;
    console.log("FAIL", label, e instanceof Error ? e.message.slice(0, 300) : e);
  }
}

async function main() {
  await check("IHSG", async () => (await y.getIndex()).price);
  await check("IHSG history", async () => (await y.getIndexHistory("3M")).length);
  await check("quotes", async () => `${(await y.getQuotes(TRACKED_SYMBOLS)).length}/${TRACKED_SYMBOLS.length}`);
  for (const s of ["BBCA", "ADRO"]) {
    await check(`${s} bars`, async () => {
      const bars = await y.getBars(s);
      return { count: bars.length, ...technicalSnapshot(bars.map((b) => b.close)) };
    });
    await check(`${s} fundamentals`, () => y.getFundamentals(s));
    await check(`${s} statements`, async () => {
      const latest = (await y.getStatements(s)).at(-1);
      if (!latest) throw new Error("no statements returned");
      // Revenue exists for every listed company: if it is missing, show the field names received.
      if (latest.revenue === null) {
        const fields = new Set((await statementRows(s)).flat().flatMap(Object.keys));
        throw new Error(`revenue missing. Related fields: ${[...fields].filter((f) => /revenue|income|interest/i.test(f)).join(", ")}`);
      }
      return latest;
    });
  }
  for (const feed of FEED_LIST) {
    await check(feed[0], async () => {
      const items = await fetchFeed(feed);
      if (!items.length) throw new Error("no items parsed");
      return { count: items.length, first: items[0].title };
    });
  }
}
main();
