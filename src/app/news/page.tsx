import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NewsList } from "@/components/news-list";
import { Message, Panel, Skeleton } from "@/components/panel";
import { attempt } from "@/lib/attempt";
import { fmtDateTime } from "@/lib/format";
import { CATEGORIES, mentions } from "@/lib/news/parse";
import { getNews } from "@/lib/news/service";

const field = "rounded border border-line bg-bg px-2 py-1.5 text-sm";

export default function NewsPage({ searchParams }: PageProps<"/news">) {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">News</h1>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <News searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function News({ searchParams }: Pick<PageProps<"/news">, "searchParams">) {
  await connection();
  const raw = await searchParams;
  const val = (k: string) => (typeof raw[k] === "string" ? (raw[k] as string).trim() : "");
  const [q, company, category, since] = [val("q").toLowerCase(), val("company").toUpperCase(), val("category"), val("since")];
  const news = await attempt(getNews);
  if (!news) return <Panel title="Headlines"><Message>News feeds are unavailable right now. Reload to retry.</Message></Panel>;

  const sinceMs = Date.parse(`${since}T00:00:00+07:00`);
  const items = news.items.filter((n) =>
    (!q || `${n.title} ${n.summary}`.toLowerCase().includes(q)) &&
    (!/^[A-Z]{4}$/.test(company) || mentions(n, company)) &&
    (!category || n.category === category) &&
    (Number.isNaN(sinceMs) || n.publishedAt.getTime() >= sinceMs),
  );

  return (
    <>
      <form key={JSON.stringify(raw)} className="flex flex-wrap gap-2">
        <input name="q" defaultValue={val("q")} placeholder="Keyword or sector, e.g. perbankan" aria-label="Keyword or sector" className={field} />
        <input name="company" defaultValue={company} placeholder="Ticker" aria-label="Ticker" className={`${field} w-24`} />
        <select name="category" defaultValue={category} aria-label="Category" className={field}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input name="since" type="date" defaultValue={since} aria-label="Published since" className={field} />
        <button className="rounded border border-line bg-raised px-3 text-sm">Filter</button>
      </form>
      <p className="text-sm">
        <Link className="text-ai hover:underline" href={`/research?prompt=${encodeURIComponent(`Summarize the latest financial news${company ? ` about ${company}` : ""}, note sentiment and possible market-moving events, and compare with recent price movement.`)}`}>
          Summarize with AI
        </Link>
      </p>
      <Panel title={`Headlines (${items.length})`} note="Latest items from ANTARA feeds. Categories are assigned by keyword.">
        <p className={`mb-3 text-xs ${news.mock ? "text-warn" : "text-muted"}`}>
          {news.mock ? "MOCK DATA, not real news · " : ""}fetched {fmtDateTime(news.fetchedAt)}
          {news.failed.length > 0 && ` · unavailable: ${news.failed.join(", ")}`}
        </p>
        <NewsList items={items} empty="No headline matches these filters." />
      </Panel>
    </>
  );
}
