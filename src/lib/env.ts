import "server-only";
import { z } from "zod";

const schema = z.object({
  MARKET_DATA_PROVIDER: z.enum(["yahoo", "mock"]).default("yahoo"),
  DATABASE_URL: z.string().optional(),
  // Used from Phase 3 (AI agent). Never expose to the client.
  OPENROUTER_API_KEY: z.string().optional(),
  OPENROUTER_MODEL: z.string().optional(),
});

export const env = schema.parse(process.env);
