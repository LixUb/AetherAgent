import { fmtDateTime } from "@/lib/format";
import type { NewsItem } from "@/lib/news/parse";
import { Message } from "./panel";

export function NewsList({ items, empty }: { items: NewsItem[]; empty: string }) {
  if (!items.length) return <Message>{empty}</Message>;
  return (
    <ul className="divide-y divide-line">
      {items.map((n) => (
        <li key={n.url} className="py-3 first:pt-0 last:pb-0">
          <a href={n.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium hover:underline">{n.title}</a>
          <p className="mt-1 text-xs text-muted">{n.source} · {fmtDateTime(n.publishedAt)} · {n.category}</p>
          {n.summary && <p className="mt-1 text-sm text-muted">{n.summary}</p>}
        </li>
      ))}
    </ul>
  );
}
