/** Provider-neutral chat interface. Add a provider by implementing LlmProvider. */
export interface ToolCall { id: string; type: "function"; function: { name: string; arguments: string } }

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[]; reasoning_content?: string }
  | { role: "tool"; tool_call_id: string; content: string };

export interface ToolSpec { type: "function"; function: { name: string; description: string; parameters: object } }

export interface LlmProvider {
  complete(input: {
    messages: ChatMessage[];
    tools: ToolSpec[];
    signal: AbortSignal;
    onText: (delta: string) => void;
  }): Promise<{ content: string; toolCalls: ToolCall[]; reasoning?: string }>;
}

export class LlmError extends Error {
  readonly retryable: boolean;
  /** Set when the provider says to slow down. */
  readonly retryAfterMs?: number;
  constructor(message: string, retryable: boolean, retryAfterMs?: number) {
    super(message);
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
  }
}
