import { z } from "zod";
import { isLocal } from "@/lib/agent/local";
import { conversationEvents } from "@/lib/agent/store";
import { currentUser } from "@/lib/auth/session";

export async function GET(request: Request, ctx: RouteContext<"/api/agent/conversations/[id]">) {
  if (!isLocal(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });
  const id = z.uuid().safeParse((await ctx.params).id);
  const events = id.success ? await conversationEvents(user.id, id.data) : null;
  return events ? Response.json({ events }) : Response.json({ error: "Not found" }, { status: 404 });
}
