import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { addItem, addList, removeItem, removeList } from "@/app/actions";
import { button, field, linkButton } from "@/components/form";
import { Message, Panel, Skeleton } from "@/components/panel";
import { attempt } from "@/lib/attempt";
import { requireUser } from "@/lib/auth/session";
import { fmtNumber, fmtSigned, toneOf } from "@/lib/format";
import { getFundamentals } from "@/lib/market/service";
import { getWatchlists } from "@/lib/user-data";

export default function WatchlistPage({ searchParams }: PageProps<"/watchlists">) {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Watchlists</h1>
      <Suspense fallback={<Skeleton />}><Lists searchParams={searchParams} /></Suspense>
    </>
  );
}

async function Lists({ searchParams }: Pick<PageProps<"/watchlists">, "searchParams">) {
  await connection();
  const user = await requireUser();
  const { error } = await searchParams;
  const lists = await getWatchlists(user.id);
  const symbols = [...new Set(lists.flatMap((l) => l.symbols))];
  const quotes = new Map(await Promise.all(symbols.map(async (s) => [s, await attempt(() => getFundamentals(s))] as const)));
  const mock = [...quotes.values()].some((q) => q?.freshness === "mock");

  return (
    <>
      {typeof error === "string" && <p role="alert" className="text-sm text-down">{error}</p>}
      <form action={addList} className="flex gap-2">
        <input name="name" required maxLength={60} placeholder="New watchlist name" aria-label="New watchlist name" className={field} />
        <button className={button}>Create</button>
      </form>
      {mock && <p className="text-xs text-warn">MOCK DATA, not real market information</p>}
      {!lists.length && <Message>No watchlists yet.</Message>}
      {lists.map((list) => (
        <Panel key={list.id} title={list.name} action={
          <form action={removeList}><input type="hidden" name="id" value={list.id} /><button className={linkButton}>Delete list</button></form>
        }>
          {list.symbols.length ? (
            <table className="w-full text-sm">
              <thead className="sr-only"><tr><th>Stock</th><th>Price</th><th>Change</th><th>Remove</th></tr></thead>
              <tbody className="divide-y divide-line">
                {list.symbols.map((s) => {
                  const q = quotes.get(s)?.data;
                  return (
                    <tr key={s}>
                      <th scope="row" className="py-2 text-left font-mono"><Link href={`/stocks/${s}`} className="hover:underline">{s}</Link></th>
                      <td className="text-right font-mono">{q ? fmtNumber(q.price) : "n/a"}</td>
                      <td className={`text-right font-mono ${q ? toneOf(q.changePct) : ""}`}>{q ? `${fmtSigned(q.changePct)}%` : "n/a"}</td>
                      <td className="text-right">
                        <form action={removeItem}><input type="hidden" name="id" value={list.id} /><input type="hidden" name="symbol" value={s} /><button className={linkButton}>Remove</button></form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : <Message>Empty list.</Message>}
          <form action={addItem} className="mt-3 flex gap-2">
            <input type="hidden" name="id" value={list.id} />
            <input name="symbol" required pattern="[A-Za-z]{4}" placeholder="Ticker" aria-label={`Add ticker to ${list.name}`} className={`${field} w-28`} />
            <button className={button}>Add</button>
          </form>
        </Panel>
      ))}
    </>
  );
}
