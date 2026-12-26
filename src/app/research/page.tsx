import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ReportCard } from "@/components/agent-view";
import { HistoryButton } from "@/components/history-button";
import { Message, Panel, Skeleton } from "@/components/panel";
import { Research } from "@/components/research";
import { attempt } from "@/lib/attempt";
import { llmFromEnv } from "@/lib/agent/session";
import { localUserId, workspace } from "@/lib/agent/store";

export default function ResearchPage({ searchParams }: PageProps<"/research">) {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">AI research</h1>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Body({ searchParams }: Pick<PageProps<"/research">, "searchParams">) {
  await connection();
  const { prompt } = await searchParams;
  const data = await attempt(async () => workspace(await localUserId()));

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        {!llmFromEnv() && (
          <p className="mb-3 rounded border border-warn/60 p-3 text-sm text-warn">
            The agent is not configured. Set OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local, then restart.
          </p>
        )}
        <Research initialPrompt={typeof prompt === "string" ? prompt.slice(0, 4000) : ""} />
      </div>
      <aside className="space-y-4">
        {!data ? <Panel title="Workspace"><Message>The database is unavailable. Check the terminal; if you do not run PostgreSQL, leave DATABASE_URL empty.</Message></Panel> : (
          <>
            <Panel title="Conversations">
              {data.conversations.length ? data.conversations.map((c) => <HistoryButton key={c.id} {...c} />) : <Message>None yet.</Message>}
            </Panel>
            <Panel title="Saved reports">
              {data.reports.length ? data.reports.map((r) => (
                <details key={r.id} className="text-sm"><summary className="cursor-pointer truncate">{r.report.title}</summary><ReportCard report={r.report} /></details>
              )) : <Message>None yet.</Message>}
            </Panel>
            <Panel title="Watchlists">
              {data.watchlists.length ? data.watchlists.map((w) => (
                <p key={w.id} className="text-sm">{w.name}: {w.symbols.map((s) => <Link key={s} href={`/stocks/${s}`} className="mr-2 font-mono hover:underline">{s}</Link>)}</p>
              )) : <Message>None yet.</Message>}
            </Panel>
          </>
        )}
      </aside>
    </div>
  );
}
