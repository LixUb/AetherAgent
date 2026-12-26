/** Shared by server and client. Everything here is JSON-serialisable. */
export interface SourceInfo { source: string; mock: boolean; fetchedAt: string }

export interface Report {
  title: string;
  summary: string;
  facts: { statement: string; ref: string }[];
  hypotheses: string[];
  scenarios: { bull: string; base: string; bear: string };
  risks: string[];
  catalysts: string[];
  limitations: string[];
}

export type Ui =
  | ({ kind: "table"; title: string; columns: string[]; rows: string[][] } & SourceInfo)
  | ({ kind: "chart"; title: string; points: { date: string; close: number }[] } & SourceInfo)
  | ({ kind: "news"; items: { title: string; url: string; source: string; summary: string; publishedAt: string; category: string }[] } & SourceInfo)
  | { kind: "report"; report: Report }
  | { kind: "notice"; text: string };

export interface PlanStep { title: string; status: "pending" | "active" | "done" }
export type TaskStatus = "running" | "waiting_approval" | "completed" | "failed" | "cancelled";

export type AgentEvent =
  | { type: "meta"; conversationId: string; taskId: string }
  | { type: "user"; text: string }
  | { type: "plan"; steps: PlanStep[] }
  | { type: "tool_start"; id: string; ref: string; tool: string; args: unknown }
  | { type: "tool_end"; id: string; ok: boolean; error?: string; ui?: Ui }
  | { type: "text"; text: string }
  | { type: "approval"; id: string; taskId: string; tool: string; summary: string; args: unknown }
  | { type: "approval_result"; id: string; approved: boolean }
  | { type: "status"; status: TaskStatus; message?: string };

/** Streamed text arrives in pieces; merge neighbours before storing or rendering. */
export function appendEvent(events: AgentEvent[], event: AgentEvent): AgentEvent[] {
  const last = events.at(-1);
  if (event.type === "text" && last?.type === "text") {
    return [...events.slice(0, -1), { type: "text", text: last.text + event.text }];
  }
  return [...events, event];
}
