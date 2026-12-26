import "server-only";
import { env } from "../env";
import type { ChatMessage } from "./llm";
import { runAgent, runCall, type Run } from "./loop";
import { openRouter } from "./openrouter";
import * as store from "./store";
import { SYSTEM_PROMPT, tools } from "./tools";
import { appendEvent, type AgentEvent, type PlanStep, type TaskStatus } from "./types";

const busy = new Set<string>();

export function llmFromEnv() {
  const { OPENROUTER_API_KEY: apiKey, OPENROUTER_MODEL: model } = env;
  return apiKey && model ? openRouter({ apiKey, model, baseUrl: env.OPENROUTER_BASE_URL }) : null;
}

interface Session {
  taskId: string; conversationId: string; userId: string;
  transcript: ChatMessage[]; events: AgentEvent[];
}

/** Runs `work`, streams events, and always persists the outcome. */
async function drive(
  s: Session, signal: AbortSignal, send: (e: AgentEvent) => void,
  work: (run: Run) => Promise<TaskStatus>,
) {
  const emit = (e: AgentEvent) => {
    s.events = appendEvent(s.events, e);
    send(e);
  };
  const executions = await store.taskExecutions(s.taskId);
  const audit = store.auditStore(s.taskId);
  const run: Run = {
    llm: llmFromEnv()!,
    tools,
    messages: s.transcript,
    audit,
    emit: (e) => {
      emit(e);
      if (e.type === "tool_start" && e.tool === "update_plan") {
        const steps = (e.args as { steps?: PlanStep[] } | undefined)?.steps;
        if (Array.isArray(steps)) emit({ type: "plan", steps });
      }
    },
    ctx: { signal, userId: s.userId, taskId: s.taskId, refs: executions.filter((x) => x.finishedAt && !x.error).map((x) => x.ref) },
    nextRef: executions.length + 1,
  };

  let status: TaskStatus;
  let problem: string | undefined;
  try {
    status = await work(run);
  } catch (e) {
    status = signal.aborted ? "cancelled" : "failed";
    problem = signal.aborted ? undefined : e instanceof Error ? e.message : String(e);
    if (problem) console.error("[agent]", problem);
  }
  emit({ type: "status", status, message: problem });
  await store.saveTask(s.taskId, { status, transcript: s.transcript, events: s.events });
  if (status === "completed") {
    const answer = s.transcript.at(-1);
    if (answer?.role === "assistant" && answer.content) await store.saveAnswer(s.conversationId, answer.content);
  }
}

export async function startRun(
  input: { message: string; conversationId?: string }, signal: AbortSignal, send: (e: AgentEvent) => void,
) {
  const userId = await store.localUserId();
  const task = await store.createTask(userId, input.conversationId, input.message);
  const user: AgentEvent = { type: "user", text: input.message };
  send({ type: "meta", conversationId: task.conversationId, taskId: task.taskId });
  send(user);
  const transcript: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT }, ...task.previous, { role: "user", content: input.message },
  ];
  await drive({ ...task, userId, transcript, events: [user] }, signal, send, runAgent);
}

export async function resolveApproval(
  input: { taskId: string; executionId: string; approved: boolean }, signal: AbortSignal, send: (e: AgentEvent) => void,
) {
  if (busy.has(input.taskId)) throw new Error("This task is already running");
  busy.add(input.taskId);
  try {
    const userId = await store.localUserId();
    const task = await store.getTask(input.taskId);
    const execution = (await store.taskExecutions(input.taskId)).find((x) => x.id === input.executionId);
    if (!task || !execution || !(await store.decide(execution.id, userId, input.approved))) {
      throw new Error("No pending approval found");
    }
    const session: Session = {
      taskId: task.id, conversationId: task.conversationId, userId,
      transcript: task.transcript as ChatMessage[], events: task.events as AgentEvent[],
    };
    await drive(session, signal, send, async (run) => {
      run.emit({ type: "approval_result", id: execution.id, approved: input.approved });
      const tool = tools.find((x) => x.name === execution.tool)!;
      let content: string;
      if (input.approved) {
        // The stored, already displayed arguments are executed, not anything sent by the client.
        content = await runCall(run, tool, execution.input, execution.id, execution.ref);
      } else {
        const error = "The user rejected this action";
        await run.audit.finish(execution.id, { error });
        run.emit({ type: "tool_end", id: execution.id, ok: false, error });
        content = JSON.stringify({ error });
      }
      run.messages.push({ role: "tool", tool_call_id: execution.callId, content });
      return (await store.pendingCount(task.id)) ? "waiting_approval" : runAgent(run);
    });
  } finally {
    busy.delete(input.taskId);
  }
}
