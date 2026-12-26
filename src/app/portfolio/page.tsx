import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { removeHolding, saveHolding } from "@/app/actions";
import { button, field, linkButton } from "@/components/form";
import { Message, Panel, Skeleton } from "@/components/panel";
import { Stats } from "@/components/stat";
import { requireUser } from "@/lib/auth/session";
import { fmtNumber, fmtOpt, fmtPct, toneOf } from "@/lib/format";
import { LOT } from "@/lib/portfolio";
import { getPortfolio } from "@/lib/user-data";

export default function PortfolioPage({ searchParams }: PageProps<"/portfolio">) {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Portfolio</h1>
      <Suspense fallback={<Skeleton />}><Portfolio searchParams={searchParams} /></Suspense>
    </>
  );
}

async function Portfolio({ searchParams }: Pick<PageProps<"/portfolio">, "searchParams">) {
  await connection();
  const user = await requireUser();
  const { error } = await searchParams;
  const { holdings, analysis: a, mock, source } = await getPortfolio(user.id);
  const ids = new Map(holdings.map((h) => [h.symbol, h.id]));

  return (
    <>
      {typeof error === "string" && <p role="alert" className="text-sm text-down">{error}</p>}
      <Panel title="Add or update a holding" note="Entered manually. Saving an existing ticker replaces it. 1 lot = 100 shares.">
        <form action={saveHolding} className="flex flex-wrap gap-2">
          <input name="symbol" required pattern="[A-Za-z]{4}" placeholder="Ticker" aria-label="Ticker" className={`${field} w-28`} />
          <input name="lots" type="number" required min={1} step={1} placeholder="Lots" aria-label="Lots" className={`${field} w-28`} />
          <input name="price" type="number" required min={0.01} step="any" placeholder="Average price" aria-label="Average price" className={`${field} w-40`} />
          <button className={button}>Save</button>
        </form>
      </Panel>

      {!holdings.length ? <Message>No holdings yet.</Message> : (
        <>
          <Panel title="Summary" note={mock ? "MOCK DATA, not real market information" : `Delayed data · ${source || "no prices available"}`}>
            <Stats items={[["Market value (IDR)", fmtNumber(a.value)], ["Cost (IDR)", fmtNumber(a.cost)], ["Unrealized P/L", fmtNumber(a.pnl)], ["Return", fmtPct(a.pnlPct)]]} />
            {a.unpriced > 0 && <p className="mt-3 text-xs text-warn">{a.unpriced} holding(s) have no price and are left out of the totals.</p>}
            {a.warnings.map((w) => <p key={w} className="mt-2 text-sm text-warn">{w}</p>)}
            <p className="mt-3 text-sm"><Link className="text-ai hover:underline" href={`/research?prompt=${encodeURIComponent("Analyze my portfolio: concentration, sector exposure, fundamentals and technical trend of each holding, and the main risks.")}`}>Analyze with AI</Link></p>
          </Panel>
          <Panel title="Holdings">
            <div className="overflow-x-auto">
              <table className="w-full text-right font-mono text-sm whitespace-nowrap">
                <thead className="text-xs text-muted"><tr>{["Stock", "Lots", "Average", "Last", "Value", "P/L", "Return", "Weight", ""].map((h, i) => <th key={i} scope="col" className={`px-2 ${i ? "" : "text-left"}`}>{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-line">
                  {a.rows.map((r) => (
                    <tr key={r.symbol}>
                      <th scope="row" className="px-2 py-2 text-left"><Link href={`/stocks/${r.symbol}`} className="hover:underline">{r.symbol}</Link></th>
                      <td className="px-2">{fmtNumber(r.shares / LOT)}</td><td className="px-2">{fmtNumber(r.averagePrice)}</td><td className="px-2">{fmtOpt(r.price)}</td>
                      <td className="px-2">{fmtOpt(r.value)}</td><td className={`px-2 ${toneOf(r.pnl ?? 0)}`}>{fmtOpt(r.pnl)}</td>
                      <td className={`px-2 ${toneOf(r.pnl ?? 0)}`}>{fmtPct(r.pnlPct)}</td><td className="px-2">{fmtPct(r.weight)}</td>
                      <td><form action={removeHolding}><input type="hidden" name="id" value={ids.get(r.symbol)} /><button className={linkButton}>Delete</button></form></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title="Sector exposure">
            <ul className="space-y-2 text-sm">
              {a.sectors.map(([sector, weight]) => (
                <li key={sector}>
                  <div className="flex justify-between"><span>{sector}</span><span className="font-mono">{fmtPct(weight)}</span></div>
                  <div className="h-1.5 rounded bg-raised"><div className="h-full rounded bg-muted" style={{ width: `${weight * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}
    </>
  );
}
