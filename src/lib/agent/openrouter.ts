import { LlmError, type LlmProvider, type ToolCall } from "./llm.ts";

/** Reads an OpenAI-style server-sent event stream. */
export async function readCompletionStream(body: ReadableStream<Uint8Array>, onText: (t: string) => void) {
  let content = "";
  let reasoning = ""; // never shown; some models require it back with their tool calls
  let buffer = "";
  let finished = false;
  const calls: ToolCall[] = [];
  const decoder = new TextDecoder();

  const handle = (line: string) => {
    if (!line.startsWith("data:")) return; // comments and keep-alives
    const data = line.slice(5).trim();
    if (data === "[DONE]") {
      finished = true;
      return;
    }
    const chunk = JSON.parse(data);
    if (chunk.error) throw new LlmError(chunk.error.message ?? "Model stream error", false);
    const choice = chunk.choices?.[0];
    if (choice?.finish_reason) finished = true;
    if (choice?.finish_reason === "length") throw new LlmError("The model hit its output limit", false);
    const delta = choice?.delta;
    reasoning += delta?.reasoning_content ?? "";
    if (delta?.content) {
      content += delta.content;
      onText(delta.content);
    }
    for (const part of delta?.tool_calls ?? []) {
      const call = (calls[part.index ?? 0] ??= { id: "", type: "function", function: { name: "", arguments: "" } });
      if (part.id) call.id = part.id;
      if (part.function?.name) call.function.name = part.function.name;
      call.function.arguments += part.function?.arguments ?? "";
    }
  };

  // Manual reader keeps this portable across runtimes.
  const reader = body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    lines.forEach(handle);
  }
  if (buffer) handle(buffer);
  if (!finished) throw new LlmError("The model stream ended early", true);
  return {
    content,
    reasoning: reasoning || undefined,
    toolCalls: calls.filter(Boolean).map((c, i) => ({ ...c, id: c.id || `call_${Date.now()}_${i}` })),
  };
}

export function openRouter(config: { apiKey: string; model: string; baseUrl?: string }): LlmProvider {
  const url = `${config.baseUrl || "https://openrouter.ai/api/v1"}/chat/completions`;
  return {
    async complete({ messages, tools, signal, onText }) {
      const res = await fetch(url, {
        method: "POST",
        signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]),
        headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json", "X-Title": "AetherAgent" },
        body: JSON.stringify({ model: config.model, messages, tools, stream: true }),
      });
      if (!res.ok || !res.body) {
        const detail = (await res.text().catch(() => "")).slice(0, 300);
        const limited = res.status === 429;
        const seconds = Number(res.headers.get("retry-after")) || 15;
        throw new LlmError(`Model API HTTP ${res.status}: ${detail}`, limited || res.status >= 500,
          limited ? Math.min(seconds, 60) * 1000 : undefined);
      }
      return readCompletionStream(res.body, onText);
    },
  };
}
