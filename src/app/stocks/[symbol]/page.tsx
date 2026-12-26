import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewsList } from "@/components/news-list";
import { Message, Panel, Skeleton } from "@/components/panel";
import { PriceChart } from "@/components/price-chart";
import { Source, Stats } from "@/components/stat";
import { attempt } from "@/lib/attempt";
import { fmtCompact, fmtDateTime, fmtNumber, fmtOpt, fmtPct, fmtSigned, toneOf } from "@/lib/format";
import { supportResistance, technicalSnapshot } from "@/lib/market/indicators";
import { getBars, getFundamentals, getStatements } from "@/lib/market/service";
import { mentions } from "@/lib/news/parse";
import { getNews } from "@/lib/news/service";

const VISIBLE = { "3M": 63, "6M": 126, "1Y": 250, "2Y": 520 } as const;

export default function StockPage(props: PageProps<"/stocks/[symbol]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[40rem]" />}>
      <Stock {...props} />
    </Suspense>
  );
}

async function Stock({ params, searchParams }: PageProps<"/stocks/[symbol]">) {
  await connection();
  const symbol = (await params).symbol.toUpperCase();
  if (!/^[A-Z]{4}$/.test(symbol)) notFound();
  const wanted = (await searchParams).range;
  const range = typeof wanted === "string" && wanted in VISIBLE ? (wanted as keyof typeof VISIBLE) : "6M";

  const [f, bars, statements, news] = await Promise.all([
    attempt(() => getFundamentals(symbol)),
    attempt(() => getBars(symbol)),
    attempt(() => getStatements(symbol)),
    attempt(getNews),
  ]);
  const d = f?.data;
  const t = bars?.data.length ? technicalSnapshot(bars.data.map((b) => b.close)) : null;
  const levels = bars ? supportResistance(bars.data) : null;
  const related = news?.items.filter((n) => mentions(n, symbol, d?.name)).slice(0, 8) ?? [];

  return (
    <>
      <header className="space-y-1">
        <h1 className="text-xl font-semibold">{symbol}{d && <span className="ml-2 text-base font-normal text-muted">{d.name}</span>}</h1>
        {d && f && (
          <>
            <p className="flex items-baseline gap-3 font-mono">
              <span className="text-3xl">{fmtNumber(d.price)}</span>
              <span className={toneOf(d.changePct)}>{fmtSigned(d.changePct)}%</span>
            </p>
            <p className="text-xs text-muted">{d.sector ?? "Sector n/a"} · {d.industry ?? "Industry n/a"} · last trade {fmtDateTime(d.asOf)}</p>
            <Source source={f.source} mock={f.freshness === "mock"} fetchedAt={fmtDateTime(f.fetchedAt)} />
          </>
        )}
      </header>

      <Panel title="Price" note="MA20 amber · MA50 blue · MA200 purple · Bollinger dashed · then volume, RSI, MACD"
        action={
          <nav aria-label="Time range" className="flex gap-1">
            {Object.keys(VISIBLE).map((r) => (
              <Link key={r} href={`/stocks/${symbol}?range=${r}`} scroll={false} aria-current={r === range ? "true" : undefined}
                className={`rounded px-2 py-1 font-mono text-xs ${r === range ? "bg-raised" : "text-muted hover:text-fg"}`}>{r}</Link>
            ))}
          </nav>
        }>
        {bars?.data.length ? (
          <>
            <Source source={bars.source} mock={bars.freshness === "mock"} fetchedAt={fmtDateTime(bars.fetchedAt)} />
            <PriceChart visible={VISIBLE[range]} bars={bars.data.map((b) => ({
              time: new Date(b.date.getTime() + 7 * 3_600_000).toISOString().slice(0, 10), // WIB trading day
              open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume,
            }))} />
          </>
        ) : <Message>Price history unavailable.</Message>}
      </Panel>

      <Panel title="Technical readings" note="Calculated from daily closes. Support and resistance are recent swing points.">
        {t && levels ? (
          <Stats items={[
            ["Trend (close vs MA50 vs MA200)", t.trend], ["RSI (14)", fmtOpt(t.rsi)],
            ["MACD", fmtOpt(t.macd)], ["MACD signal", fmtOpt(t.macdSignal)],
            ["MA20", fmtOpt(t.ma20)], ["MA50", fmtOpt(t.ma50)], ["MA200", fmtOpt(t.ma200)],
            ["Support / resistance", `${fmtOpt(levels.support)} / ${fmtOpt(levels.resistance)}`],
          ]} />
        ) : <Message>Not enough data.</Message>}
      </Panel>

      <Panel title="Fundamentals" note="n/a means the provider has no value. Some ratios do not apply to banks.">
        {d ? (
          <>
            <Stats items={[
              ["Market cap", `${d.currency} ${fmtCompact(d.marketCap)}`], ["Volume", fmtCompact(d.volume)],
              ["52-week high", fmtOpt(d.high52)], ["52-week low", fmtOpt(d.low52)],
              ["PER", fmtOpt(d.per)], ["PBV", fmtOpt(d.pbv)], ["EPS", fmtOpt(d.eps)], ["Dividend yield", fmtPct(d.dividendYield)],
              ["ROE", fmtPct(d.roe)], ["ROA", fmtPct(d.roa)], ["DER (x)", fmtOpt(d.der)], ["Current ratio", fmtOpt(d.currentRatio)],
              ["Revenue growth", fmtPct(d.revenueGrowth)], ["Net income growth", fmtPct(d.earningsGrowth)],
              [`Operating cash flow, TTM (${d.financialCurrency ?? d.currency})`, fmtCompact(d.operatingCashFlow)],
              [`Free cash flow, TTM (${d.financialCurrency ?? d.currency})`, fmtCompact(d.freeCashFlow)],
            ]} />
            {d.financialCurrency && d.financialCurrency !== d.currency && (
              <p className="mt-3 text-xs text-warn">Statements are in {d.financialCurrency}, so PER, PBV and EPS are hidden to avoid mixing currencies.</p>
            )}
          </>
        ) : <Message>Fundamentals unavailable.</Message>}
      </Panel>

      <Panel title="Annual financial statements" note={d?.financialCurrency ? `In ${d.financialCurrency}` : undefined}>
        {statements?.data.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-right font-mono text-sm whitespace-nowrap">
              <thead className="text-xs text-muted">
                <tr><th scope="col" className="pr-4 text-left">Item</th>
                  {statements.data.map((s) => <th key={s.date.toISOString()} scope="col" className="px-2">{s.date.getUTCFullYear()}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {([["Revenue", "revenue"], ["Net income", "netIncome"], ["Total assets", "totalAssets"], ["Equity", "equity"],
                  ["Total debt", "totalDebt"], ["Operating cash flow", "operatingCashFlow"], ["Free cash flow", "freeCashFlow"]] as const).map(([label, key]) => (
                  <tr key={key}><th scope="row" className="py-2 pr-4 text-left font-sans font-normal">{label}</th>
                    {statements.data.map((s) => <td key={s.date.toISOString()} className="px-2">{fmtCompact(s[key])}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Message>Statement history unavailable.</Message>}
      </Panel>

      <p className="text-sm">
        <Link className="text-ai hover:underline" href={`/research?prompt=${encodeURIComponent(`Analyze ${symbol}: fundamentals, valuation, technical trend, recent news, risks, catalysts, and bull, base and bear scenarios.`)}`}>
          Analyze {symbol} with AI
        </Link>
        <Link className="ml-4 text-muted hover:underline" href={`/alerts?symbol=${symbol}`}>Set alert</Link>
        <Link className="ml-4 text-muted hover:underline" href="/watchlists">Watchlists</Link>
      </p>

      <Panel title="Related news" note="Matched by ticker or company name in recent headlines">
        <NewsList items={related} empty={news ? "No recent headlines mention this company." : "News unavailable."} />
      </Panel>
    </>
  );
}
