import Link from "next/link";
import { connection } from "next/server";
import { fmtCompact, fmtDateTime, fmtNumber, fmtSigned, toneOf } from "@/lib/format";
import { breadth, movers } from "@/lib/market/analytics";
import { getIndex, getIndexHistory, getTrackedQuotes } from "@/lib/market/service";
import { RANGES, rangeSchema, type Quote, type Sourced } from "@/lib/market/types";
import { TRACKED_SYMBOLS } from "@/lib/market/universe";
import { LineChart } from "./line-chart";
import { Message, Panel } from "./panel";

async function attempt<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    console.error("[market]", error);
    return null;
  }
}

const Unavailable = () => <Message>Data unavailable from the provider right now. Reload to retry.</Message>;

function Attribution({ meta }: { meta: Sourced<unknown> }) {
  const mock = meta.freshness === "mock";
  return (
    <p className={`text-xs ${mock ? "text-warn" : "text-muted"}`}>
      {mock ? "MOCK DATA, not real market information" : `Delayed data · ${meta.source}`} · fetched {fmtDateTime(meta.fetchedAt)}
    </p>
  );
}

export async function IndexPanel({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const range = rangeSchema.parse((await searchParams).range);
  const [index, history] = await Promise.all([
    attempt(getIndex),
    attempt(() => getIndexHistory(range)),
  ]);

  return (
    <Panel title="IHSG · Jakarta Composite Index"
      action={
        <nav aria-label="Time range" className="flex gap-1">
          {RANGES.map((r) => (
            <Link key={r} href={`/?range=${r}`} scroll={false} aria-current={r === range ? "true" : undefined}
              className={`rounded px-2 py-1 font-mono text-xs ${r === range ? "bg-raised text-fg" : "text-muted hover:text-fg"}`}>
              {r}
            </Link>
          ))}
        </nav>
      }>
      {index ? (
        <div className="mb-4">
          <p className="flex flex-wrap items-baseline gap-3 font-mono">
            <span className="text-3xl">{fmtNumber(index.data.price)}</span>
            <span className={toneOf(index.data.change)}>
              {fmtSigned(index.data.change)} ({fmtSigned(index.data.changePct)}%)
            </span>
          </p>
          <p className="text-xs text-muted">Last trade {fmtDateTime(index.data.asOf)}</p>
          <Attribution meta={index} />
        </div>
      ) : <Unavailable />}
      {history ? <LineChart points={history.data} label={`IHSG closing price, ${range}`} /> : <Unavailable />}
    </Panel>
  );
}

function QuoteTable({ quotes, metric }: { quotes: Quote[]; metric: "change" | "volume" }) {
  if (!quotes.length) return <Message>No stocks in this group.</Message>;
  return (
    <table className="w-full text-sm">
      <thead className="sr-only">
        <tr><th>Stock</th><th>Price (IDR)</th><th>{metric === "change" ? "Change" : "Volume"}</th></tr>
      </thead>
      <tbody className="divide-y divide-line">
        {quotes.map((q) => (
          <tr key={q.symbol}>
            <th scope="row" className="py-2 text-left font-mono font-medium" title={q.name}>{q.symbol}</th>
            <td className="py-2 text-right font-mono">{fmtNumber(q.price)}</td>
            <td className={`py-2 pl-3 text-right font-mono ${metric === "change" ? toneOf(q.changePct) : "text-muted"}`}>
              {metric === "change" ? `${fmtSigned(q.changePct)}%` : fmtCompact(q.volume)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export async function TrackedPanels() {
  await connection(); // never bake market data (or a failure) into the build
  const result = await attempt(getTrackedQuotes);
  if (!result || !result.data.length) {
    return <Panel title="Tracked stocks"><Unavailable /></Panel>;
  }
  const b = breadth(result.data);
  const m = movers(result.data);
  const note = `Among ${result.data.length} of ${TRACKED_SYMBOLS.length} tracked stocks, not the whole exchange`;

  return (
    <div className="space-y-4">
      <Panel title="Market breadth" note={note}>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {([["Advancers", b.advancers, "text-up"], ["Decliners", b.decliners, "text-down"], ["Unchanged", b.unchanged, "text-muted"]] as const).map(
            ([label, value, tone]) => (
              <div key={label}>
                <dt className="text-xs text-muted">{label}</dt>
                <dd className={`font-mono text-2xl ${tone}`}>{value}</dd>
              </div>
            ))}
        </dl>
        <div className="mt-3"><Attribution meta={result} /></div>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Top gainers"><QuoteTable quotes={m.gainers} metric="change" /></Panel>
        <Panel title="Top losers"><QuoteTable quotes={m.losers} metric="change" /></Panel>
        <Panel title="Most active" note="By share volume"><QuoteTable quotes={m.active} metric="volume" /></Panel>
      </div>
    </div>
  );
}
