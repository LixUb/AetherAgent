import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Message, Panel, Skeleton } from "@/components/panel";
import { Source } from "@/components/stat";
import { fmtCompact, fmtDateTime, fmtOpt, fmtPct } from "@/lib/format";
import { loadRows } from "@/lib/market/screen-data";

export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Comparison</h1>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Comparison searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Comparison({ searchParams }: Pick<PageProps<"/compare">, "searchParams">) {
  await connection();
  const { s } = await searchParams;
  const symbols = [...new Set([s ?? []].flat())].filter((x) => /^[A-Z]{4}$/.test(x)).slice(0, 4);
  const rows = symbols.length >= 2 ? await loadRows(symbols) : [];
  if (rows.length < 2) {
    return <Panel title="Nothing to compare"><Message>Pick 2 to 4 stocks in the <Link href="/stocks" className="underline">explorer</Link>. Stocks without data are skipped.</Message></Panel>;
  }
  type Row = (typeof rows)[number];
  const metrics: [string, (r: Row) => string][] = [
    ["Price", (r) => fmtOpt(r.fundamentals.price)], ["Market cap", (r) => fmtCompact(r.fundamentals.marketCap)],
    ["PER", (r) => fmtOpt(r.fundamentals.per)], ["PBV", (r) => fmtOpt(r.fundamentals.pbv)],
    ["ROE", (r) => fmtPct(r.fundamentals.roe)], ["ROA", (r) => fmtPct(r.fundamentals.roa)],
    ["DER (x)", (r) => fmtOpt(r.fundamentals.der)], ["Dividend yield", (r) => fmtPct(r.fundamentals.dividendYield)],
    ["Revenue growth", (r) => fmtPct(r.fundamentals.revenueGrowth)], ["Net income growth", (r) => fmtPct(r.fundamentals.earningsGrowth)],
    ["RSI (14)", (r) => fmtOpt(r.technicals?.rsi ?? null)], ["Trend", (r) => r.technicals?.trend ?? "n/a"],
  ];
  return (
    <Panel title="Side by side">
      <Source source={rows[0].source} mock={rows[0].mock} fetchedAt={fmtDateTime(rows[0].fetchedAt)} />
      <div className="overflow-x-auto">
        <table className="mt-2 w-full text-right font-mono text-sm whitespace-nowrap">
          <thead><tr><th scope="col" className="text-left text-xs text-muted">Metric</th>
            {rows.map((r) => <th key={r.fundamentals.symbol} scope="col" className="px-2"><Link href={`/stocks/${r.fundamentals.symbol}`} className="hover:underline">{r.fundamentals.symbol}</Link></th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {metrics.map(([label, get]) => (
              <tr key={label}><th scope="row" className="py-2 text-left font-sans font-normal">{label}</th>
                {rows.map((r) => <td key={r.fundamentals.symbol} className="px-2">{get(r)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
