import "server-only";
import { cacheLife } from "next/cache";
import { env } from "../env";
import { parseFeed, type NewsItem } from "./parse";

const FEEDS = [
  ["ANTARA · Bursa", "https://www.antaranews.com/rss/ekonomi-bursa.xml"],
  ["ANTARA · Finansial", "https://www.antaranews.com/rss/ekonomi-finansial.xml"],
  ["ANTARA · Ekonomi", "https://www.antaranews.com/rss/ekonomi.xml"],
] as const;

export async function fetchFeed([source, url]: readonly [string, string]) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${source}: HTTP ${res.status}`);
  return parseFeed(await res.text(), source);
}

export async function getNews() {
  "use cache";
  cacheLife("minutes");
  if (env.MARKET_DATA_PROVIDER === "mock") {
    const item: NewsItem = {
      title: "Sample headline about BBCA dividen", url: "https://example.com/sample", source: "Mock feed",
      summary: "Synthetic item for offline UI development.", publishedAt: new Date("2000-01-03"), category: "corporate action",
    };
    return { items: [item], failed: [] as string[], mock: true, fetchedAt: new Date() };
  }
  const results = await Promise.allSettled(FEEDS.map(fetchFeed));
  const failed = FEEDS.filter((_, i) => results[i].status === "rejected").map(([s]) => s);
  if (failed.length === FEEDS.length) throw new Error("All news feeds failed");
  const byUrl = new Map(
    results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])).map((n) => [n.url, n]),
  );
  const items = [...byUrl.values()].sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  return { items, failed, mock: false, fetchedAt: new Date() };
}

export const FEED_LIST = FEEDS;
