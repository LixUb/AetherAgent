"use client";

import { CandlestickSeries, createChart } from "lightweight-charts";
import { useEffect, useRef } from "react";
import { toCandles } from "@/lib/candles";
import type { PricePoint } from "@/lib/market/types";

const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
const MAX_CANDLES = 60;

export function LineChart({ points, label }: { points: PricePoint[]; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const size = Math.max(1, Math.ceil(points.length / MAX_CANDLES));

  useEffect(() => {
    if (!ref.current) return;
    const chart = createChart(ref.current, {
      autoSize: true,
      layout: { background: { color: "transparent" }, textColor: "#8b93a1" },
      grid: { vertLines: { visible: false }, horzLines: { color: "#1b1e24" } },
      timeScale: { borderColor: "#23272f" },
      rightPriceScale: { borderColor: "#23272f" },
      handleScroll: false,
      handleScale: false,
    });
    // One row per day: the chart rejects duplicate times.
    const days = new Map(points.map((p) => [isoDay.format(p.date), p.close]));
    chart.addSeries(CandlestickSeries, {
      upColor: "#35c48a", downColor: "#f26669", wickUpColor: "#35c48a", wickDownColor: "#f26669", borderVisible: false,
    }).setData(toCandles([...days].map(([time, value]) => ({ time, value })), size));
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [points, size]);

  if (points.length < 2) return <p className="py-10 text-center text-sm text-muted">Not enough history.</p>;

  return (
    <figure>
      <div ref={ref} className="h-56 w-full" role="img" aria-label={label} />
      <figcaption className="mt-2 text-xs text-muted">
        Candles built from closing prices, {size === 1 ? "1 session" : `${size} sessions`} each.
      </figcaption>
    </figure>
  );
}
