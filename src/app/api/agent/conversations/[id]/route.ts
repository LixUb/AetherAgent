import { z } from "zod";
import { isLocal } from "@/lib/agent/http";
import { conversationEvents, localUserId } from "@/lib/agent/store";

export async function GET(request: Request, ctx: RouteContext<"/api/agent/conversations/[id]">) {
  if (!isLocal(request)) return Response.json({ error: "Forbidden" }, { status: 403 });
  const id = z.uuid().safeParse((await ctx.params).id);
  const events = id.success ? await conversationEvents(await localUserId(), id.data) : null;
  return events ? Response.json({ events }) : Response.json({ error: "Not found" }, { status: 404 });
}
