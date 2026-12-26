import "server-only";
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as pgliteDrizzle } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as pgDrizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { migrate as migratePg } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { env } from "../env";
import * as schema from "./schema";

type Db = PostgresJsDatabase<typeof schema>;
const options = { schema, casing: "snake_case" } as const;
const migrations = { migrationsFolder: "drizzle" };

async function connect(): Promise<Db> {
  if (env.DATABASE_URL) {
    const db = pgDrizzle(postgres(env.DATABASE_URL), options);
    await migratePg(db, migrations);
    return db;
  }
  // No server needed: an embedded Postgres stored in ./.data
  mkdirSync(".data", { recursive: true });
  const db = pgliteDrizzle(new PGlite(".data/pg"), options);
  await migratePglite(db, migrations);
  return db as unknown as Db; // same query API
}

const cache = globalThis as unknown as { db?: Promise<Db> };

export function getDb() {
  cache.db ??= connect().catch((e) => {
    cache.db = undefined;
    throw e;
  });
  return cache.db;
}
