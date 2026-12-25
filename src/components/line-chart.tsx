import { fmtNumber } from "@/lib/format";
import type { PricePoint } from "@/lib/market/types";

const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Jakarta" });

export function LineChart({ points, label }: { points: PricePoint[]; label: string }) {
  if (points.length < 2) return <p className="py-10 text-center text-sm text-muted">Not enough history.</p>;
  const closes = points.map((p) => p.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || 1;
  const t0 = points[0].date.getTime();
  const dt = points[points.length - 1].date.getTime() - t0 || 1;
  const path = points
    .map((p, i) => {
      const x = ((p.date.getTime() - t0) / dt) * 100;
      const y = 100 - ((p.close - min) / span) * 100;
      return `${i ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join("");
  const up = closes[closes.length - 1] >= closes[0];

  return (
    <figure>
      <div className="flex gap-2">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={label}
          className={`h-56 w-full overflow-visible ${up ? "text-up" : "text-down"}`}>
          <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="flex flex-col justify-between font-mono text-xs text-muted">
          <span>{fmtNumber(max)}</span>
          <span>{fmtNumber(min)}</span>
        </div>
      </div>
      <figcaption className="mt-2 flex justify-between text-xs text-muted">
        <span>{day.format(points[0].date)}</span>
        <span>{day.format(points[points.length - 1].date)}</span>
      </figcaption>
    </figure>
  );
}
