import { fmtDateTime } from "@/lib/format";
import type { Report, SourceInfo, Ui } from "@/lib/agent/types";
import { LineChart } from "./line-chart";
import { NewsList } from "./news-list";
import type { Category } from "@/lib/news/parse";
import { Source } from "./stat";

const Meta = (m: SourceInfo) => <Source source={m.source} mock={m.mock} fetchedAt={fmtDateTime(new Date(m.fetchedAt))} />;

export function ReportCard({ report }: { report: Report }) {
  const list = (title: string, items: string[]) =>
    items.length > 0 && (
      <div><h4 className="text-xs text-muted">{title}</h4><ul className="list-disc pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
    );
  return (
    <article className="space-y-3 rounded-lg border border-ai/40 p-4 text-sm">
      <h3 className="text-base font-medium">{report.title}</h3>
      <p>{report.summary}</p>
      <div>
        <h4 className="text-xs text-muted">Facts cited from tool results (check them against the cited data)</h4>
        <ul className="list-disc pl-5">{report.facts.map((f, i) => <li key={i}>{f.statement} <span className="font-mono text-xs text-muted">[{f.ref}]</span></li>)}</ul>
      </div>
      {list("AI hypotheses, not verified", report.hypotheses)}
      <dl className="grid gap-2 sm:grid-cols-3">
        {Object.entries(report.scenarios).map(([k, v]) => (
          <div key={k} className="rounded border border-line p-2"><dt className="text-xs text-muted capitalize">{k} scenario</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {list("Risks", report.risks)}
      {list("Catalysts", report.catalysts)}
      {list("Limitations", report.limitations)}
      <p className="text-xs text-muted">AI-generated research, not investment advice.</p>
    </article>
  );
}

export function UiBlock({ ui }: { ui: Ui }) {
  switch (ui.kind) {
    case "notice":
      return <p className="text-sm text-up">{ui.text}</p>;
    case "report":
      return <ReportCard report={ui.report} />;
    case "chart":
      return (
        <div className="space-y-2 rounded-lg border border-line p-3">
          <h3 className="text-sm">{ui.title}</h3>
          <Meta {...ui} />
          <LineChart label={ui.title} points={ui.points.map((p) => ({ date: new Date(p.date), close: p.close }))} />
        </div>
      );
    case "news":
      return (
        <div className="space-y-2 rounded-lg border border-line p-3">
          <Meta {...ui} />
          <NewsList empty="No matching headlines." items={ui.items.map((n) => ({ ...n, category: n.category as Category, publishedAt: new Date(n.publishedAt) }))} />
        </div>
      );
    case "table":
      return (
        <div className="space-y-2 rounded-lg border border-line p-3">
          <h3 className="text-sm">{ui.title}</h3>
          <Meta {...ui} />
          <div className="overflow-x-auto">
            <table className="w-full text-right font-mono text-sm whitespace-nowrap">
              <thead className="text-xs text-muted"><tr>{ui.columns.map((c, i) => <th key={i} scope="col" className={`px-2 ${i ? "" : "text-left"}`}>{c}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">
                {ui.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className={`px-2 py-1 ${j ? "" : "text-left"}`}>{cell}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
        </div>
      );
  }
}
