import { z } from "zod";
import { LlmError, type ChatMessage, type LlmProvider, type ToolCall } from "./llm.ts";
import { toSpec, type Tool, type ToolContext } from "./tool.ts";
import type { AgentEvent, TaskStatus } from "./types.ts";

export interface AuditStore {
  start(row: { tool: string; ref: string; callId: string; input: unknown }): Promise<string>;
  finish(id: string, result: { output?: unknown; error?: string }): Promise<void>;
  requestApproval(executionId: string): Promise<void>;
}

export interface Run {
  llm: LlmProvider;
  tools: Tool[];
  messages: ChatMessage[]; // mutated: the transcript
  audit: AuditStore;
  emit: (e: AgentEvent) => void;
  ctx: ToolContext;
  nextRef: number;
  maxSteps?: number;
  retryDelayMs?: number;
}

const TIMEOUT_MS = 45_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Sleep that ends at once when the user presses Stop. */
const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal.addEventListener("abort", stop, { once: true });
  });
const message = (e: unknown) =>
  e instanceof z.ZodError ? `Invalid data: ${z.prettifyError(e)}` : e instanceof Error ? e.message : String(e);

function withDeadline<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  const limit = AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]);
  return new Promise((resolve, reject) => {
    const stop = () => reject(new Error(signal.aborted ? "Cancelled" : "Tool timed out"));
    if (limit.aborted) stop();
    limit.addEventListener("abort", stop, { once: true });
    work.then(resolve, reject).finally(() => limit.removeEventListener("abort", stop));
  });
}

/** Validates input and output. Read-only tools are retried on transient failures. */
export async function executeTool(tool: Tool, args: unknown, ctx: ToolContext, retryDelayMs = 800) {
  const input = tool.input.parse(args) as never;
  for (let attempt = 0; ; attempt++) {
    ctx.signal.throwIfAborted();
    try {
      const result = await withDeadline(tool.run(input, ctx), ctx.signal);
      return { data: tool.output.parse(result.data), ui: result.ui };
    } catch (e) {
      const transient = /fetch failed|timed out|429|50\d|ECONN|socket/i.test(message(e));
      if (tool.approval || !transient || attempt >= 2 || ctx.signal.aborted) throw e;
      await sleep(retryDelayMs * (attempt + 1));
    }
  }
}

/** Runs one call, records it, and returns what the model should see. */
export async function runCall(
  run: Pick<Run, "audit" | "emit" | "ctx" | "retryDelayMs">, tool: Tool, args: unknown, executionId: string, ref: string,
): Promise<string> {
  try {
    const { data, ui } = await executeTool(tool, args, run.ctx, run.retryDelayMs);
    await run.audit.finish(executionId, { output: data });
    run.ctx.refs.push(ref);
    run.emit({ type: "tool_end", id: executionId, ok: true, ui });
    return JSON.stringify({ ref, data });
  } catch (e) {
    const error = message(e).slice(0, 500);
    await run.audit.finish(executionId, { error });
    run.emit({ type: "tool_end", id: executionId, ok: false, error });
    return JSON.stringify({ ref, error });
  }
}

const parseArgs = (call: ToolCall): unknown => {
  try {
    return JSON.parse(call.function.arguments || "{}");
  } catch {
    return undefined; // fails schema validation and is reported to the model
  }
};

async function complete(run: Run, specs: ReturnType<typeof toSpec>[]) {
  for (let attempt = 0; ; attempt++) {
    let streamed = false;
    try {
      return await run.llm.complete({
        messages: run.messages,
        tools: specs,
        signal: run.ctx.signal,
        onText: (text) => {
          streamed = true;
          run.emit({ type: "text", text });
        },
      });
    } catch (e) {
      const retryable = e instanceof LlmError ? e.retryable : /fetch failed/.test(message(e));
      // Never retry after text was shown: it would be duplicated.
      const wait = e instanceof LlmError ? e.retryAfterMs : undefined;
      // Per-minute limits need more, longer attempts than a transient failure.
      if (!retryable || streamed || attempt >= (wait ? 5 : 2) || run.ctx.signal.aborted) throw e;
      await pause(wait ?? (run.retryDelayMs ?? 800) * (attempt + 1), run.ctx.signal);
    }
  }
}

export async function runAgent(run: Run): Promise<TaskStatus> {
  const specs = run.tools.map(toSpec);
  for (let step = 0; step < (run.maxSteps ?? 12); step++) {
    run.ctx.signal.throwIfAborted();
    const reply = await complete(run, specs);
    if (!reply.toolCalls.length) {
      if (!reply.content) throw new Error("The model returned an empty answer");
      run.messages.push({ role: "assistant", content: reply.content });
      return "completed";
    }
    run.messages.push({
      role: "assistant", content: reply.content || null, tool_calls: reply.toolCalls,
      ...(reply.reasoning && { reasoning_content: reply.reasoning }),
    });

    // Register calls in order, then run independent reads in parallel.
    let waiting = false;
    const jobs: (() => Promise<ChatMessage | null>)[] = [];
    for (const call of reply.toolCalls) {
      const tool = run.tools.find((t) => t.name === call.function.name);
      const args = parseArgs(call);
      const ref = `E${run.nextRef++}`;
      const id = await run.audit.start({ tool: call.function.name, ref, callId: call.id, input: args ?? null });
      run.emit({ type: "tool_start", id, ref, tool: call.function.name, args });
      const reject = async (error: string): Promise<ChatMessage> => {
        await run.audit.finish(id, { error });
        run.emit({ type: "tool_end", id, ok: false, error });
        return { role: "tool", tool_call_id: call.id, content: JSON.stringify({ ref, error }) };
      };
      if (!tool) {
        jobs.push(() => reject("Unknown tool"));
      } else if (tool.approval) {
        const parsed = tool.input.safeParse(args);
        if (!parsed.success) {
          jobs.push(() => reject(`Invalid arguments: ${z.prettifyError(parsed.error)}`));
          continue;
        }
        jobs.push(async () => {
          await run.audit.requestApproval(id);
          waiting = true;
          run.emit({ type: "approval", id, taskId: run.ctx.taskId, tool: tool.name, summary: tool.approval!(parsed.data as never), args: parsed.data });
          return null;
        });
      } else {
        jobs.push(async () => ({ role: "tool", tool_call_id: call.id, content: await runCall(run, tool, args, id, ref) }));
      }
    }
    const results = await Promise.all(jobs.map((job) => job()));
    run.messages.push(...results.filter((m) => m !== null));
    if (waiting) return "waiting_approval";
  }
  throw new Error("Stopped: the task needed too many steps");
}
