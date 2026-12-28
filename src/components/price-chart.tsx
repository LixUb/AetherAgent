"use client";

import {
  CandlestickSeries, createChart, LineSeries, LineStyle, type ISeriesApi,
} from "lightweight-charts";
import { useEffect, useRef } from "react";
import { toCandles } from "@/lib/candles";
import { bollinger, macd, rsi, sma, type Series } from "@/lib/market/indicators";

export interface ChartBar { time: string; open: number; high: number; low: number; close: number; volume: number }

export function PriceChart({ bars, visible }: { bars: ChartBar[]; visible: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const chart = createChart(ref.current!, {
      autoSize: true,
      layout: { background: { color: "transparent" }, textColor: "#8b93a1", panes: { separatorColor: "#23272f" } },
      grid: { vertLines: { color: "#1b1e24" }, horzLines: { color: "#1b1e24" } },
      timeScale: { borderColor: "#23272f" },
      rightPriceScale: { borderColor: "#23272f" },
    });
    const closes = bars.map((b) => b.close);
    const line = (values: Series, color: string, pane = 0, dashed = false): ISeriesApi<"Line"> => {
      const s = chart.addSeries(LineSeries, {
        color, lineWidth: 1, priceLineVisible: false, lastValueVisible: false,
        lineStyle: dashed ? LineStyle.Dashed : LineStyle.Solid,
      }, pane);
      s.setData(bars.flatMap((b, i) => (values[i] === null ? [] : [{ time: b.time, value: values[i]! }])));
      return s;
    };

    chart.addSeries(CandlestickSeries, {
      upColor: "#35c48a", downColor: "#f26669", wickUpColor: "#35c48a", wickDownColor: "#f26669", borderVisible: false,
    }).setData(bars);
    line(sma(closes, 20), "#e8b04b");
    line(sma(closes, 50), "#5aa9e6");
    line(sma(closes, 200), "#c77dff");
    const bb = bollinger(closes);
    line(bb.upper, "#566072", 0, true);
    line(bb.lower, "#566072", 0, true);

    const UP = "#35c48a";
    const DOWN = "#f26669";
    const candleStyle = { upColor: UP, downColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, borderVisible: false };
    const rows = (values: Series) =>
      bars.flatMap((b, i) => (values[i] === null ? [] : [{ time: b.time, value: values[i]! }]));

    // Volume: colour still follows the price direction of the day.
    chart.addSeries(CandlestickSeries, { ...candleStyle, priceFormat: { type: "volume" } }, 1).setData(
      toCandles(bars.map((b) => ({ time: b.time, value: b.volume }))).map((c, i) => {
        const color = bars[i].close >= bars[i].open ? UP : DOWN;
        return { ...c, color, wickColor: color };
      }),
    );
    const strength = chart.addSeries(CandlestickSeries, candleStyle, 2);
    strength.setData(toCandles(rows(rsi(closes))));
    for (const price of [30, 70]) strength.createPriceLine({ price, color: "#566072", lineStyle: LineStyle.Dashed });
    const m = macd(closes);
    // MACD histogram: colour still shows above or below zero.
    chart.addSeries(CandlestickSeries, { ...candleStyle, priceLineVisible: false, lastValueVisible: false }, 3).setData(
      toCandles(rows(m.histogram)).map((c) => {
        const color = c.close >= 0 ? UP : DOWN;
        return { ...c, color, wickColor: color };
      }),
    );
    line(m.line, "#5aa9e6", 3);
    line(m.signal, "#e8b04b", 3);

    chart.panes().forEach((pane, i) => pane.setStretchFactor(i === 0 ? 4 : 1));
    chart.timeScale().setVisibleLogicalRange({ from: bars.length - visible, to: bars.length });
    return () => chart.remove();
  }, [bars, visible]);

  return <div ref={ref} data-lenis-prevent className="h-[620px] w-full" role="group" aria-label="Candlestick chart with volume, RSI and MACD" />;
}
