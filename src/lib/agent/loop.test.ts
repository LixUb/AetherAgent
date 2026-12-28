import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { LlmError, type ChatMessage, type LlmProvider, type ToolCall } from "./llm.ts";
import { runAgent, type Run } from "./loop.ts";
import { readCompletionStream } from "./openrouter.ts";
import { defineTool } from "./tool.ts";
import type { AgentEvent } from "./types.ts";

const call = (id: string, name: string, args: string): ToolCall => ({ id, type: "function", function: { name, arguments: args } });
let flaky = 0;
let writes = 0;
const tools = [
  defineTool({
    name: "read", description: "", input: z.object({ s: z.string() }), output: z.string(),
    run: async ({ s }) => {
      if (s === "flaky" && flaky++ === 0) throw new Error("fetch failed");
      return { data: s };
    },
  }),
  defineTool({
    name: "write", description: "", input: z.object({ name: z.string() }), output: z.string(),
    approval: ({ name }) => `Save ${name}`,
    run: async () => { writes++; return { data: "saved" }; },
  }),
];

function setup(replies: { content?: string; toolCalls?: ToolCall[] }[]) {
  const events: AgentEvent[] = [];
  const messages: ChatMessage[] = [{ role: "user", content: "go" }];
  let n = 0;
  const llm: LlmProvider = { complete: async () => ({ content: "", toolCalls: [], ...replies.shift() }) };
  const run: Run = {
    llm, tools, messages, nextRef: 1, retryDelayMs: 0,
    emit: (e) => events.push(e),
    ctx: { signal: new AbortController().signal, userId: "u", taskId: "t", refs: [] },
    audit: { start: async () => `x${n++}`, finish: async () => {}, requestApproval: async () => {} },
  };
  return { run, events, messages };
}

test("runs tools, retries transient errors and reports bad input to the model", async () => {
  const { run, messages } = setup([
    { toolCalls: [call("a", "read", '{"s":"flaky"}'), call("b", "read", "not json"), call("c", "nope", "{}")] },
    { content: "done" },
  ]);
  assert.equal(await runAgent(run), "completed");
  const results = messages.flatMap((m) => (m.role === "tool" ? [JSON.parse(m.content)] : []));
  assert.equal(results[0].data, "flaky");
  assert.match(results[1].error, /Invalid/);
  assert.equal(results[2].error, "Unknown tool");
  assert.deepEqual(run.ctx.refs, ["E1"]);
});

test("a tool needing approval pauses without running", async () => {
  const { run, events } = setup([{ toolCalls: [call("a", "write", '{"name":"x"}')] }]);
  assert.equal(await runAgent(run), "waiting_approval");
  assert.equal(writes, 0);
  assert.ok(events.some((e) => e.type === "approval" && e.summary === "Save x"));
});

test("step limit and cancellation stop the run", async () => {
  const loop = Array.from({ length: 3 }, (_, i) => ({ toolCalls: [call(`${i}`, "read", '{"s":"a"}')] }));
  const a = setup(loop);
  a.run.maxSteps = 2;
  await assert.rejects(runAgent(a.run), /too many steps/);
  const b = setup([]);
  b.run.ctx.signal = AbortSignal.abort();
  await assert.rejects(runAgent(b.run));
});

test("stream parser joins split chunks and tool arguments", async () => {
  const sse = [
    ': keep-alive\n\ndata: {"choices":[{"delta":{"content":"Hi"}}]}\n\nda',
    'ta: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"c1","function":{"name":"read","arguments":"{\\"s\\":"}}]}}]}\n\n',
    'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"1}"}}]},"finish_reason":"tool_calls"}]}\n\ndata: [DONE]\n\n',
  ];
  const stream = (parts: string[]) => new ReadableStream<Uint8Array>({
    start(c) { parts.forEach((p) => c.enqueue(new TextEncoder().encode(p))); c.close(); },
  });
  const out = await readCompletionStream(stream(sse), () => {});
  assert.equal(out.content, "Hi");
  assert.deepEqual(out.toolCalls, [call("c1", "read", '{"s":1}')]);
  await assert.rejects(readCompletionStream(stream([sse[0]]), () => {}), LlmError);
});

test("waits out rate limits, keeps reasoning with tool calls, and Stop ends the wait", async () => {
  const { run, messages } = setup([]);
  let n = 0;
  run.llm = {
    complete: async () => {
      if (n++ < 4) throw new LlmError("429", true, 1);
      return n === 5
        ? { content: "", reasoning: "r", toolCalls: [call("a", "read", '{"s":"a"}')] }
        : { content: "done", toolCalls: [] };
    },
  };
  assert.equal(await runAgent(run), "completed");
  assert.ok(messages.some((m) => m.role === "assistant" && m.reasoning_content === "r"));

  const stopped = setup([]).run;
  const stop = new AbortController();
  stopped.ctx.signal = stop.signal;
  stopped.llm = { complete: async () => { throw new LlmError("429", true, 60_000); } };
  setTimeout(() => stop.abort(), 10);
  await assert.rejects(runAgent(stopped));
});
