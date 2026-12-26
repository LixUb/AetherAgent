import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDb } from "../db/client";
import * as t from "../db/schema";
import type { ChatMessage } from "./llm";
import type { AuditStore } from "./loop";
import type { AgentEvent, Report, TaskStatus } from "./types";

/** Single local user until authentication arrives in Phase 4. */
export async function localUserId() {
  const db = await getDb();
  await db.insert(t.users).values({ email: "local@aetheragent" }).onConflictDoNothing();
  const [user] = await db.select().from(t.users).where(eq(t.users.email, "local@aetheragent"));
  return user.id;
}

export async function createTask(userId: string, conversationId: string | undefined, objective: string) {
  const db = await getDb();
  let id = conversationId;
  if (id) {
    const [found] = await db.select().from(t.conversations).where(and(eq(t.conversations.id, id), eq(t.conversations.userId, userId)));
    if (!found) throw new Error("Conversation not found");
  } else {
    [{ id }] = await db.insert(t.conversations).values({ userId, title: objective.slice(0, 80) }).returning();
  }
  const history = await db.select().from(t.messages).where(eq(t.messages.conversationId, id)).orderBy(desc(t.messages.createdAt)).limit(10);
  await db.insert(t.messages).values({ conversationId: id, role: "user", content: objective });
  const [task] = await db.insert(t.agentTasks).values({ conversationId: id, objective, status: "running" }).returning();
  const previous: ChatMessage[] = history.reverse().map((m) => ({ role: m.role, content: String(m.content) }));
  return { conversationId: id, taskId: task.id, previous };
}

export async function getTask(taskId: string) {
  const db = await getDb();
  const [task] = await db.select().from(t.agentTasks).where(eq(t.agentTasks.id, taskId));
  return task;
}

export async function saveTask(
  taskId: string, state: { status: TaskStatus; transcript: ChatMessage[]; events: AgentEvent[] },
) {
  const db = await getDb();
  await db.update(t.agentTasks).set(state).where(eq(t.agentTasks.id, taskId));
}

export async function saveAnswer(conversationId: string, text: string) {
  const db = await getDb();
  await db.insert(t.messages).values({ conversationId, role: "assistant", content: text });
}

export function auditStore(taskId: string): AuditStore {
  return {
    async start({ tool, ref, callId, input }) {
      const db = await getDb();
      const [row] = await db.insert(t.toolExecutions).values({ taskId, tool, ref, callId, input }).returning();
      return row.id;
    },
    async finish(id, { output, error }) {
      const db = await getDb();
      await db.update(t.toolExecutions).set({ output: output ?? null, error, finishedAt: new Date() }).where(eq(t.toolExecutions.id, id));
    },
    async requestApproval(executionId) {
      const db = await getDb();
      await db.insert(t.approvals).values({ executionId });
    },
  };
}

export async function taskExecutions(taskId: string) {
  const db = await getDb();
  return db.select().from(t.toolExecutions).where(eq(t.toolExecutions.taskId, taskId)).orderBy(asc(t.toolExecutions.startedAt));
}

/** Atomic: a pending approval can be decided exactly once. */
export async function decide(executionId: string, userId: string, approved: boolean) {
  const db = await getDb();
  const rows = await db.update(t.approvals)
    .set({ status: approved ? "approved" : "rejected", decidedBy: userId, decidedAt: new Date() })
    .where(and(eq(t.approvals.executionId, executionId), eq(t.approvals.status, "pending")))
    .returning();
  return rows.length === 1;
}

export async function pendingCount(taskId: string) {
  const db = await getDb();
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(t.approvals)
    .innerJoin(t.toolExecutions, eq(t.approvals.executionId, t.toolExecutions.id))
    .where(and(eq(t.toolExecutions.taskId, taskId), eq(t.approvals.status, "pending")));
  return row.n;
}

export async function saveReport(userId: string, taskId: string, report: Report) {
  const db = await getDb();
  await db.insert(t.reports).values({ userId, taskId, title: report.title, body: report });
}

export async function saveWatchlist(userId: string, name: string, symbols: string[]) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    await tx.insert(t.stocks).values(symbols.map((s) => ({ symbol: s, name: s }))).onConflictDoNothing();
    const [list] = await tx.insert(t.watchlists).values({ userId, name }).returning();
    await tx.insert(t.watchlistItems).values(symbols.map((symbol) => ({ watchlistId: list.id, symbol })));
  });
}

export async function workspace(userId: string) {
  const db = await getDb();
  const [conversations, reports, lists, items] = await Promise.all([
    db.select().from(t.conversations).where(eq(t.conversations.userId, userId)).orderBy(desc(t.conversations.createdAt)).limit(30),
    db.select().from(t.reports).where(eq(t.reports.userId, userId)).orderBy(desc(t.reports.createdAt)).limit(10),
    db.select().from(t.watchlists).where(eq(t.watchlists.userId, userId)).orderBy(desc(t.watchlists.createdAt)).limit(10),
    db.select().from(t.watchlistItems),
  ]);
  return {
    conversations: conversations.map((c) => ({ id: c.id, title: c.title })),
    reports: reports.map((r) => ({ id: r.id, report: r.body as Report })),
    watchlists: lists.map((l) => ({ id: l.id, name: l.name, symbols: items.filter((i) => i.watchlistId === l.id).map((i) => i.symbol) })),
  };
}
export type Workspace = Awaited<ReturnType<typeof workspace>>;

export async function conversationEvents(userId: string, conversationId: string) {
  const db = await getDb();
  const [found] = await db.select().from(t.conversations).where(and(eq(t.conversations.id, conversationId), eq(t.conversations.userId, userId)));
  if (!found) return null;
  const tasks = await db.select().from(t.agentTasks).where(eq(t.agentTasks.conversationId, conversationId)).orderBy(asc(t.agentTasks.createdAt));
  return tasks.flatMap((task) => (task.events ?? []) as AgentEvent[]);
}
