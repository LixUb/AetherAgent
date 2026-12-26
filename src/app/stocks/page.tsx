import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { Message, Panel, Skeleton } from "@/components/panel";
import { Source } from "@/components/stat";
import { fmtCompact, fmtDateTime, fmtNumber, fmtOpt, fmtPct, fmtSigned, toneOf } from "@/lib/format";
import { loadRows } from "@/lib/market/screen-data";
import { screen, SORT_KEYS, type Filters } from "@/lib/market/screener";
import { TRACKED_SYMBOLS } from "@/lib/market/universe";
import { z } from "zod";

const n = z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().finite().optional()).catch(undefined);
const s = z.string().min(1).optional().catch(undefined);
const filterSchema = z.object({
  q: s, sector: s, industry: s, trend: s,
  maxPer: n, maxPbv: n, minRoe: n, minYield: n, maxDer: n, minCap: n, minRsi: n, maxRsi: n,
  aboveMa: z.enum(["ma50", "ma200"]).optional().catch(undefined),
  sort: z.enum(SORT_KEYS).optional().catch(undefined),
  dir: z.enum(["asc", "desc"]).optional().catch(undefined),
});

const field = "w-full rounded border border-line bg-bg px-2 py-1.5 text-sm";
const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block text-xs text-muted"><span>{label}</span>{children}</label>
);

export default function ExplorerPage({ searchParams }: PageProps<"/stocks">) {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Stock explorer</h1>
      <form action="/stocks/go" className="flex gap-2">
        <input name="symbol" required pattern="[A-Za-z]{4}" aria-label="Open any ticker" placeholder="Open any IDX ticker, e.g. TLKM" className={`${field} max-w-xs`} />
        <button className="rounded border border-line bg-raised px-3 text-sm">Open</button>
      </form>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/stocks">, "searchParams">) {
  await connection();
  const raw = await searchParams;
  const parsed = filterSchema.parse(raw);
  // Percent inputs -> fractions.
  const filters: Filters = {
    ...parsed,
    minRoe: parsed.minRoe === undefined ? undefined : parsed.minRoe / 100,
    minYield: parsed.minYield === undefined ? undefined : parsed.minYield / 100,
  };
  const all = await loadRows(TRACKED_SYMBOLS);
  const rows = screen(all, filters);
  const options = (key: "sector" | "industry") =>
    [...new Set(all.flatMap((r) => r.fundamentals[key] ?? []))].sort();
  const val = (k: string) => (typeof raw[k] === "string" ? (raw[k] as string) : "");
  const select = (name: string, label: string, values: readonly string[], any = "Any") => (
    <Field label={label}>
      <select name={name} defaultValue={val(name)} className={field}>
        <option value="">{any}</option>
        {values.map((v) => <option key={v}>{v}</option>)}
      </select>
    </Field>
  );
  const input = (name: string, label: string) => (
    <Field label={label}><input name={name} type="number" step="any" defaultValue={val(name)} className={field} /></Field>
  );
  const first = all[0];

  return (
    <>
      <Panel title="Filters" note={`${all.length} of ${TRACKED_SYMBOLS.length} tracked stocks loaded`}>
        <form key={JSON.stringify(raw)} className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
          <Field label="Ticker or name"><input name="q" defaultValue={val("q")} className={field} /></Field>
          {select("sector", "Sector", options("sector"))}
          {select("industry", "Industry", options("industry"))}
          {input("minCap", "Min market cap (IDR tn)")}
          {input("maxPer", "Max PER")}
          {input("maxPbv", "Max PBV")}
          {input("minRoe", "Min ROE %")}
          {input("minYield", "Min dividend yield %")}
          {input("maxDer", "Max DER (x)")}
          {input("minRsi", "Min RSI")}
          {input("maxRsi", "Max RSI")}
          {select("trend", "Trend", ["up", "down", "sideways"])}
          {select("aboveMa", "Price above", ["ma50", "ma200"])}
          {select("sort", "Sort by", SORT_KEYS, "symbol")}
          {select("dir", "Direction", ["asc", "desc"], "default")}
          <div className="flex items-end gap-3">
            <button className="rounded border border-line bg-raised px-3 py-1.5 text-sm">Apply</button>
            <Link href="/stocks" className="py-1.5 text-sm text-muted">Reset</Link>
          </div>
        </form>
      </Panel>

      <Panel title={`Results (${rows.length})`} note="Tick 2 to 4 stocks, then Compare. Manage saved stocks under Watchlists.">
        {first && <Source source={first.source} mock={first.mock} fetchedAt={fmtDateTime(first.fetchedAt)} />}
        {rows.length ? (
          <form action="/compare">
            <div className="overflow-x-auto">
              <table className="mt-2 w-full text-right font-mono text-sm whitespace-nowrap">
                <thead className="text-xs text-muted">
                  <tr>{["Stock", "Price", "Change", "Market cap", "PER", "PBV", "ROE", "Yield", "RSI", "Trend"].map((h, i) => (
                    <th key={h} scope="col" className={`px-2 py-1 ${i === 0 ? "text-left" : ""}`}>{h}</th>))}</tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map(({ fundamentals: f, technicals: t }) => (
                    <tr key={f.symbol}>
                      <th scope="row" className="px-2 py-2 text-left">
                        <input type="checkbox" name="s" value={f.symbol} aria-label={`Compare ${f.symbol}`} className="mr-2" />
                        <Link href={`/stocks/${f.symbol}`} title={f.name} className="hover:underline">{f.symbol}</Link>
                      </th>
                      <td className="px-2">{fmtNumber(f.price)}</td>
                      <td className={`px-2 ${toneOf(f.changePct)}`}>{fmtSigned(f.changePct)}%</td>
                      <td className="px-2">{fmtCompact(f.marketCap)}</td>
                      <td className="px-2">{fmtOpt(f.per)}</td>
                      <td className="px-2">{fmtOpt(f.pbv)}</td>
                      <td className="px-2">{fmtPct(f.roe)}</td>
                      <td className="px-2">{fmtPct(f.dividendYield)}</td>
                      <td className="px-2">{fmtOpt(t?.rsi ?? null)}</td>
                      <td className="px-2">{t?.trend ?? "n/a"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button className="mt-3 rounded border border-line bg-raised px-3 py-1.5 text-sm">Compare</button>
          </form>
        ) : <Message>{all.length ? "No stock matches these filters." : "Data unavailable from the provider right now."}</Message>}
      </Panel>
    </>
  );
}
