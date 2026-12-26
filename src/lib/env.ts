import "server-only";
import { z } from "zod";

const schema = z.object({
  MARKET_DATA_PROVIDER: z.enum(["yahoo", "mock"]).default("yahoo"),
  /** Empty means: use the embedded database. */
  DATABASE_URL: z.string().optional(),
  // AI agent. Never expose to the client.
  OPENROUTER_API_KEY: z.string().optional(),
  OPENROUTER_MODEL: z.string().optional(),
  /** For testing against a stand-in server. */
  OPENROUTER_BASE_URL: z.string().optional(),
});

export const env = schema.parse(process.env);
