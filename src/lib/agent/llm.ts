/** Provider-neutral chat interface. Add a provider by implementing LlmProvider. */
export interface ToolCall { id: string; type: "function"; function: { name: string; arguments: string } }

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export interface ToolSpec { type: "function"; function: { name: string; description: string; parameters: object } }

export interface LlmProvider {
  complete(input: {
    messages: ChatMessage[];
    tools: ToolSpec[];
    signal: AbortSignal;
    onText: (delta: string) => void;
  }): Promise<{ content: string; toolCalls: ToolCall[] }>;
}

export class LlmError extends Error {
  readonly retryable: boolean;
  constructor(message: string, retryable: boolean) {
    super(message);
    this.retryable = retryable;
  }
}
