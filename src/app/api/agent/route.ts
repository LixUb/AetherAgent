import { z } from "zod";
import { guard, stream } from "@/lib/agent/http";
import { startRun } from "@/lib/agent/session";

const body = z.object({ message: z.string().trim().min(1).max(4000), conversationId: z.uuid().optional() });

export async function POST(request: Request) {
  const blocked = guard(request);
  if (blocked) return blocked;
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  return stream(request, (signal, send) => startRun(input.data, signal, send));
}
