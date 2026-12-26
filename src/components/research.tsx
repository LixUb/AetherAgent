"use client";

import * as m from "motion/react-m";
import { Check, Circle, LoaderCircle, Wrench, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { appendEvent, type AgentEvent, type PlanStep } from "@/lib/agent/types";
import { UiBlock } from "./agent-view";

const button = "rounded border border-line bg-raised px-3 py-1.5 text-sm disabled:opacity-40";
const EXAMPLE = "Find Indonesian banking stocks with strong fundamentals, compare their valuation, analyze their technical trends, and identify the most interesting candidates.";

function Plan({ steps, running }: { steps: PlanStep[]; running: boolean }) {
  return (
    <ol aria-label="Plan" className="space-y-1 rounded-lg border border-ai/40 p-3 text-sm">
      {steps.map((s, i) => {
        const Icon = s.status === "done" ? Check : s.status === "active" && running ? LoaderCircle : Circle;
        return <li key={i} className="flex gap-2"><Icon aria-label={s.status} className={`mt-0.5 size-4 shrink-0 text-ai ${s.status === "active" && running ? "animate-spin motion-reduce:animate-none" : ""}`} />{s.title}</li>;
      })}
    </ol>
  );
}

export function Research({ initialPrompt }: { initialPrompt: string }) {
  const router = useRouter();
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [draft, setDraft] = useState(initialPrompt);
  const [conversationId, setConversationId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const abort = useRef<AbortController | null>(null);

  async function stream(url: string, body: object) {
    setBusy(true);
    setError(undefined);
    abort.current = new AbortController();
    try {
      const res = await fetch(url, { method: "POST", signal: abort.current.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error ?? `Request failed (${res.status})`);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split("\n");
        buffer = lines.pop()!;
        for (const line of lines.filter(Boolean)) {
          const event = JSON.parse(line) as AgentEvent;
          if (event.type === "meta") setConversationId(event.conversationId);
          else setEvents((all) => appendEvent(all, event));
        }
      }
    } catch (e) {
      if (abort.current.signal.aborted) setEvents((all) => [...all, { type: "status", status: "cancelled" }]);
      else setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
      router.refresh(); // update history, reports and watchlists
    }
  }

  async function open(id: string) {
    const res = await fetch(`/api/agent/conversations/${id}`);
    if (!res.ok) return setError("Could not load that conversation.");
    setEvents((await res.json()).events);
    setConversationId(id);
    setError(undefined);
  }

  const ends = new Map(events.flatMap((e) => (e.type === "tool_end" ? [[e.id, e] as const] : [])));
  const decided = new Map(events.flatMap((e) => (e.type === "approval_result" ? [[e.id, e.approved] as const] : [])));
  const pending = new Set(events.flatMap((e) => (e.type === "approval" && !decided.has(e.id) ? [e.id] : [])));
  // Only the newest plan of each request is shown.
  const stale = new Set<number>();
  let lastPlan = -1;
  events.forEach((e, i) => {
    if (e.type === "user") lastPlan = -1;
    if (e.type === "plan") {
      if (lastPlan >= 0) stale.add(lastPlan);
      lastPlan = i;
    }
  });

  return (
    <div className="space-y-4">
      <OpenBridge onOpen={open} disabled={busy} onNew={() => { setEvents([]); setConversationId(undefined); setError(undefined); }} />
      <div className="space-y-3" role="log" aria-label="Conversation" aria-busy={busy}>
        {!events.length && (
          <button className="text-left text-sm text-muted hover:text-fg" onClick={() => setDraft(EXAMPLE)}>Try: {EXAMPLE}</button>
        )}
        {events.map((e, i) => {
          if (e.type === "user") return <p key={i} className="ml-auto w-fit max-w-[85%] rounded-lg bg-raised px-3 py-2 text-sm">{e.text}</p>;
          if (e.type === "text") return <p key={i} className="text-sm leading-6 whitespace-pre-wrap">{e.text}</p>;
          if (e.type === "plan") return stale.has(i) ? null : <Plan key={i} steps={e.steps} running={busy} />;
          if (e.type === "tool_start") {
            if (e.tool === "update_plan") return null;
            const end = ends.get(e.id);
            const Icon = !end ? (pending.has(e.id) || !busy ? Wrench : LoaderCircle) : end.ok ? Check : X;
            return (
              <div key={i} className="space-y-2">
                <details className="text-xs text-muted">
                  <summary className="flex cursor-pointer items-center gap-2 font-mono">
                    <Icon className={`size-3.5 ${end && !end.ok ? "text-down" : ""}`} aria-label={end ? (end.ok ? "succeeded" : "failed") : "not finished"} />
                    {e.ref} {e.tool}{end?.error ? `: ${end.error}` : ""}
                  </summary>
                  <pre className="mt-1 overflow-x-auto rounded bg-surface p-2">{JSON.stringify(e.args, null, 2)}</pre>
                </details>
                {end?.ui && <UiBlock ui={end.ui} />}
              </div>
            );
          }
          if (e.type === "approval") {
            const choice = decided.get(e.id);
            const send = (approved: boolean) => stream("/api/agent/approve", { taskId: e.taskId, executionId: e.id, approved });
            return (
              <m.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-2 rounded-lg border border-warn/60 p-3 text-sm">
                <p className="font-medium text-warn">{choice === undefined ? "Approval needed" : choice ? "Approved" : "Rejected"}</p>
                <p>{e.summary}</p>
                <details className="text-xs text-muted"><summary className="cursor-pointer">Parameters ({e.tool})</summary>
                  <pre className="mt-1 overflow-x-auto">{JSON.stringify(e.args, null, 2)}</pre></details>
                {choice === undefined && (
                  <div className="flex gap-2">
                    <button className={button} disabled={busy} onClick={() => send(true)}>Approve</button>
                    <button className={button} disabled={busy} onClick={() => send(false)}>Reject</button>
                  </div>
                )}
              </m.div>
            );
          }
          if (e.type === "status") {
            const text = { completed: "Task completed", failed: "Task failed", cancelled: "Task cancelled", waiting_approval: "Waiting for your approval", running: "Running" }[e.status];
            return <p key={i} className={`border-b border-line pb-2 text-xs ${e.status === "failed" ? "text-down" : "text-muted"}`}>{text}{e.message ? `: ${e.message}` : ""}</p>;
          }
          return null;
        })}
      </div>
      {error && <p role="alert" className="text-sm text-down">{error}</p>}
      <form className="sticky bottom-0 flex items-end gap-2 bg-bg py-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          const message = draft.trim();
          if (!message || busy) return;
          setDraft("");
          void stream("/api/agent", { message, conversationId });
        }}>
        <textarea value={draft} onChange={(ev) => setDraft(ev.target.value)} rows={2} maxLength={4000} aria-label="Ask AetherAgent" placeholder="Ask AetherAgent"
          onKeyDown={(ev) => { if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); ev.currentTarget.form?.requestSubmit(); } }}
          className="w-full rounded border border-line bg-surface px-3 py-2 text-sm" />
        {busy
          ? <button type="button" className={button} onClick={() => abort.current?.abort()}>Stop</button>
          : <button className={button} disabled={!draft.trim()}>Send</button>}
      </form>
    </div>
  );
}

/** History links live in the server-rendered sidebar and announce clicks with a DOM event. */
function OpenBridge({ onOpen, onNew, disabled }: { onOpen: (id: string) => void; onNew: () => void; disabled: boolean }) {
  const handle = useEffectEvent((e: Event) => {
    if (!disabled) onOpen((e as CustomEvent<string>).detail);
  });
  useEffect(() => {
    const listen = (e: Event) => handle(e);
    window.addEventListener("open-conversation", listen);
    return () => window.removeEventListener("open-conversation", listen);
  }, []);
  return (
    <span>
      <button className={button} disabled={disabled} onClick={onNew}>New conversation</button>
    </span>
  );
}
