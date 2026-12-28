import type { AgentEvent } from "./types";
import { send } from "../telegram";

/** Collects a run's events, then sends the answer and any approval requests to Telegram. */
export function relay(heading: string) {
  let text = "";
  let status = "failed";
  let problem = "";
  let conversationId: string | undefined;
  const approvals: { id: string; summary: string }[] = [];
  return {
    get conversationId() {
      return conversationId;
    },
    on(e: AgentEvent) {
      if (e.type === "meta") conversationId = e.conversationId;
      if (e.type === "tool_start") text = ""; // keep only the final answer
      if (e.type === "text") text += e.text;
      if (e.type === "approval") approvals.push(e);
      if (e.type === "status") {
        status = e.status;
        problem = e.message ?? "";
      }
    },
    async flush() {
      const body = status === "failed" ? `Gagal: ${problem.slice(0, 300)}` : text.trim();
      if (body) await send(`${heading}\n\n${body}`);
      for (const a of approvals) {
        await send(`Perlu persetujuanmu:\n${a.summary}`, [
          { text: "Setujui", data: `y:${a.id}` }, { text: "Tolak", data: `n:${a.id}` },
        ]);
      }
      return status;
    },
  };
}
