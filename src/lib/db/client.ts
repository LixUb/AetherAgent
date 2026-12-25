import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../env";
import * as schema from "./schema";

export function createDb() {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return drizzle(postgres(env.DATABASE_URL), { schema, casing: "snake_case" });
}
