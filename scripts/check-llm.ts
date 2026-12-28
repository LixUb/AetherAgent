// Sends a two-step tool-calling request with the settings in .env.local: npm run check:llm
import type { ChatMessage, ToolSpec } from "../src/lib/agent/llm";
import { openRouter } from "../src/lib/agent/openrouter";

const tools: ToolSpec[] = [{
  type: "function",
  function: {
    name: "get_number",
    description: "Returns a secret number.",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
}];

async function main() {
  try {
    process.loadEnvFile(".env.local");
  } catch {}
  const { OPENROUTER_API_KEY: apiKey, OPENROUTER_MODEL: model, OPENROUTER_BASE_URL: baseUrl } = process.env;
  if (!apiKey || !model) throw new Error("Set OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local");
  const llm = openRouter({ apiKey, model, baseUrl });
  const ask = (messages: ChatMessage[]) =>
    llm.complete({ messages, tools, signal: AbortSignal.timeout(90_000), onText: () => {} });

  const messages: ChatMessage[] = [{ role: "user", content: "Call get_number, then tell me the number." }];
  const first = await ask(messages);
  if (!first.toolCalls.length) throw new Error(`The model did not call the tool. It said: ${first.content.slice(0, 200)}`);
  console.log("OK   tool call", first.toolCalls[0].function.name);
  messages.push({
    role: "assistant", content: first.content || null, tool_calls: first.toolCalls,
    ...(first.reasoning && { reasoning_content: first.reasoning }),
  });
  for (const c of first.toolCalls) messages.push({ role: "tool", tool_call_id: c.id, content: "4817" });
  const second = await ask(messages);
  if (!second.content.includes("4817")) throw new Error(`Tool result not used. It said: ${second.content.slice(0, 200)}`);
  console.log("OK   answer uses the tool result");
}

main().catch((e) => {
  process.exitCode = 1;
  console.log("FAIL", e instanceof Error ? e.message : e);
});
