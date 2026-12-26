import { z } from "zod";
import type { Ui } from "./types.ts";

export interface ToolContext {
  signal: AbortSignal;
  userId: string;
  taskId: string;
  /** Refs (E1, E2, ...) of tool calls that succeeded in this task. */
  refs: string[];
}

export interface Tool {
  name: string;
  description: string;
  input: z.ZodType;
  output: z.ZodType;
  /** When set, the tool changes data: it runs only after the user approves this summary. */
  approval?: (args: never) => string;
  run: (args: never, ctx: ToolContext) => Promise<{ data: unknown; ui?: Ui }>;
}

/** Keeps argument types inside a tool definition while allowing a uniform list. */
export function defineTool<I extends z.ZodType, O extends z.ZodType>(tool: {
  name: string;
  description: string;
  input: I;
  output: O;
  approval?: (args: z.infer<I>) => string;
  run: (args: z.infer<I>, ctx: ToolContext) => Promise<{ data: z.infer<O>; ui?: Ui }>;
}): Tool {
  return tool as unknown as Tool;
}

export const toSpec = (t: Tool) => ({
  type: "function" as const,
  function: { name: t.name, description: t.description, parameters: z.toJSONSchema(t.input, { io: "input" }) },
});
