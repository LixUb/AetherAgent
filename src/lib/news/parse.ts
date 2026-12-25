import { XMLParser } from "fast-xml-parser";
import { z } from "zod";

export const CATEGORIES = ["corporate action", "earnings", "monetary policy", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface NewsItem {
  title: string; url: string; summary: string; source: string;
  publishedAt: Date; category: Category;
}

const RULES: [Category, RegExp][] = [
  ["corporate action", /\b(dividen|buyback|rights? issue|stock split|akuisisi|merger|ipo|rups|tender offer)\b/i],
  ["earnings", /\b(laba|rugi|pendapatan|kinerja keuangan|kuartal|semester)\b/i],
  ["monetary policy", /\b(suku bunga|bi[- ]rate|bank indonesia|inflasi|the fed|rupiah|kebijakan moneter)\b/i],
];
/** Keyword heuristic, not AI. */
export const categorize = (text: string): Category => RULES.find(([, re]) => re.test(text))?.[0] ?? "other";

const itemSchema = z.object({
  title: z.string().min(1),
  link: z.url({ protocol: /^https?$/ }),
  pubDate: z.coerce.date(),
  description: z.string().catch(""),
});

/** Feed content is untrusted: keep plain text and http(s) links only. */
const plain = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

export function parseFeed(xml: string, source: string): NewsItem[] {
  const doc = new XMLParser({ parseTagValue: false, htmlEntities: true }).parse(xml);
  const raw: unknown = doc?.rss?.channel?.item ?? [];
  return (Array.isArray(raw) ? raw : [raw]).flatMap((entry) => {
    const p = itemSchema.safeParse(entry);
    if (!p.success) return [];
    const title = plain(p.data.title);
    const summary = plain(p.data.description).slice(0, 280);
    return [{ title, summary, source, url: p.data.link, publishedAt: p.data.pubDate, category: categorize(`${title} ${summary}`) }];
  });
}

/** Tickers match as whole upper-case words; company names are case-insensitive. */
export function mentions(item: NewsItem, symbol: string, name?: string) {
  const text = `${item.title} ${item.summary}`;
  if (new RegExp(`\\b${symbol}\\b`).test(text)) return true;
  const short = name?.replace(/^PT\s+|\s*\(Persero\)|\s+Tbk\.?.*$/gi, "").trim();
  return !!short && short.length > 3 && text.toLowerCase().includes(short.toLowerCase());
}
