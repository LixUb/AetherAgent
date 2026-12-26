import { z } from "zod";
import { guard, stream } from "@/lib/agent/http";
import { resolveApproval } from "@/lib/agent/session";

const body = z.object({ taskId: z.uuid(), executionId: z.uuid(), approved: z.boolean() });

export async function POST(request: Request) {
  const user = await guard(request);
  if (user instanceof Response) return user;
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  return stream(request, (signal, send) => resolveApproval(user.id, input.data, signal, send));
}
