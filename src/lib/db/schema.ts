import {
  boolean, index, jsonb, numeric, pgEnum, pgTable, primaryKey, text, timestamp, uuid, bigint, date, unique,
} from "drizzle-orm/pg-core";

const id = () => uuid().primaryKey().defaultRandom();
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  email: text().notNull().unique(),
  passwordHash: text(),
  name: text(),
  createdAt: createdAt(),
});
const userId = () => uuid().notNull().references(() => users.id, { onDelete: "cascade" });

export const stocks = pgTable("stocks", {
  symbol: text().primaryKey(),
  name: text().notNull(),
  sector: text(),
  industry: text(),
});
const symbol = () => text().notNull().references(() => stocks.symbol);

export const priceBars = pgTable("price_bars", {
  symbol: symbol(),
  day: date().notNull(),
  open: numeric().notNull(),
  high: numeric().notNull(),
  low: numeric().notNull(),
  close: numeric().notNull(),
  volume: bigint({ mode: "number" }).notNull(),
  source: text().notNull(),
  fetchedAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.symbol, t.day, t.source] })]);

export const newsItems = pgTable("news_items", {
  id: id(),
  url: text().notNull().unique(),
  title: text().notNull(),
  source: text().notNull(),
  publishedAt: timestamp({ withTimezone: true }).notNull(),
});

export const watchlists = pgTable("watchlists", {
  id: id(), userId: userId(), name: text().notNull(), createdAt: createdAt(),
});
export const watchlistItems = pgTable("watchlist_items", {
  watchlistId: uuid().notNull().references(() => watchlists.id, { onDelete: "cascade" }),
  symbol: symbol(),
}, (t) => [primaryKey({ columns: [t.watchlistId, t.symbol] })]);

export const holdings = pgTable("holdings", {
  id: id(), userId: userId(), symbol: symbol(),
  shares: bigint({ mode: "number" }).notNull(),
  averagePrice: numeric().notNull(),
}, (t) => [unique().on(t.userId, t.symbol)]);

export const alerts = pgTable("alerts", {
  id: id(), userId: userId(), symbol: symbol(),
  condition: jsonb().notNull(),
  active: boolean().notNull().default(true),
  /** News alerts only notify about items published after this. */
  checkedAt: timestamp({ withTimezone: true }),
  createdAt: createdAt(),
});

export const conversations = pgTable("conversations", {
  id: id(), userId: userId(), title: text().notNull(), createdAt: createdAt(),
});
const conversationId = () => uuid().notNull().references(() => conversations.id, { onDelete: "cascade" });

export const messageRole = pgEnum("message_role", ["user", "assistant"]);
export const messages = pgTable("messages", {
  id: id(), conversationId: conversationId(),
  role: messageRole().notNull(),
  content: jsonb().notNull(),
  createdAt: createdAt(),
}, (t) => [index().on(t.conversationId, t.createdAt)]);

export const taskStatus = pgEnum("task_status", ["queued", "running", "waiting_approval", "completed", "failed", "cancelled"]);
export const agentTasks = pgTable("agent_tasks", {
  id: id(), conversationId: conversationId(),
  objective: text().notNull(),
  plan: jsonb(),
  status: taskStatus().notNull().default("queued"),
  /** Model messages, kept so a task can resume after approval. */
  transcript: jsonb().notNull().default([]),
  /** What the user saw, for replay. */
  events: jsonb().notNull().default([]),
  createdAt: createdAt(),
});

/** Audit log: one row per tool call. */
export const toolExecutions = pgTable("tool_executions", {
  id: id(),
  taskId: uuid().notNull().references(() => agentTasks.id, { onDelete: "cascade" }),
  tool: text().notNull(),
  ref: text().notNull(),
  callId: text().notNull(),
  input: jsonb().notNull(),
  output: jsonb(),
  error: text(),
  startedAt: createdAt(),
  finishedAt: timestamp({ withTimezone: true }),
}, (t) => [index().on(t.taskId)]);

export const approvalStatus = pgEnum("approval_status", ["pending", "approved", "rejected"]);
export const approvals = pgTable("approvals", {
  id: id(),
  executionId: uuid().notNull().unique().references(() => toolExecutions.id, { onDelete: "cascade" }),
  status: approvalStatus().notNull().default("pending"),
  decidedBy: uuid().references(() => users.id),
  decidedAt: timestamp({ withTimezone: true }),
});

export const reports = pgTable("reports", {
  id: id(), userId: userId(),
  taskId: uuid().references(() => agentTasks.id, { onDelete: "set null" }),
  title: text().notNull(),
  body: jsonb().notNull(),
  createdAt: createdAt(),
});

export const sessions = pgTable("sessions", {
  /** SHA-256 of the cookie token; the token itself is never stored. */
  tokenHash: text().primaryKey(),
  userId: userId(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
});

export const notifications = pgTable("notifications", {
  id: id(), userId: userId(),
  message: text().notNull(),
  url: text(),
  read: boolean().notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index().on(t.userId, t.createdAt)]);

export const schedules = pgTable("schedules", {
  id: id(), userId: userId(),
  prompt: text().notNull(),
  /** HH:MM in Asia/Jakarta. */
  time: text().notNull(),
  weekdaysOnly: boolean().notNull().default(true),
  /** YYYY-MM-DD (Jakarta) of the last run. */
  lastRunDay: text(),
  createdAt: createdAt(),
});
