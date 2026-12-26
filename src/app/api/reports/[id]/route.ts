import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { Report } from "@/lib/agent/types";
import { currentUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { reports } from "@/lib/db/schema";

/** Markdown download of a saved report, owner only. */
export async function GET(_: Request, ctx: RouteContext<"/api/reports/[id]">) {
  const user = await currentUser();
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!user || !id.success) return new Response("Not found", { status: 404 });
  const [row] = await (await getDb()).select().from(reports).where(and(eq(reports.id, id.data), eq(reports.userId, user.id)));
  if (!row) return new Response("Not found", { status: 404 });
  const r = row.body as Report;
  const list = (title: string, items: string[]) => (items.length ? `## ${title}\n\n${items.map((x) => `- ${x}`).join("\n")}\n\n` : "");
  const markdown =
    `# ${r.title}\n\n${r.summary}\n\n` +
    list("Facts (cited tool results)", r.facts.map((f) => `${f.statement} [${f.ref}]`)) +
    list("AI hypotheses, not verified", r.hypotheses) +
    list("Scenarios", [`Bull: ${r.scenarios.bull}`, `Base: ${r.scenarios.base}`, `Bear: ${r.scenarios.bear}`]) +
    list("Risks", r.risks) + list("Catalysts", r.catalysts) + list("Limitations", r.limitations) +
    `AI-generated research, not investment advice. Saved ${row.createdAt.toISOString()}.\n`;
  return new Response(markdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="report-${id.data.slice(0, 8)}.md"` },
  });
}
