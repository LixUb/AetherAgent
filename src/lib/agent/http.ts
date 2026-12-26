import "server-only";
import { llmFromEnv } from "./session";
import type { AgentEvent } from "./types";

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const recent: number[] = [];

/** There is no login yet, so the agent only answers same-origin requests on this machine. */
export function isLocal(request: Request) {
  const host = request.headers.get("host") ?? "";
  const origin = request.headers.get("origin");
  return LOCAL.test(host) && (!origin || URL.parse(origin)?.host === host);
}

export function guard(request: Request) {
  if (!isLocal(request)) return Response.json({ error: "Open the app via localhost to use the agent." }, { status: 403 });
  const now = Date.now();
  while (recent.length && recent[0] < now - 60_000) recent.shift();
  if (recent.length >= 20) return Response.json({ error: "Too many requests. Wait a minute." }, { status: 429 });
  recent.push(now);
  if (!llmFromEnv()) {
    return Response.json({ error: "Set OPENROUTER_API_KEY and OPENROUTER_MODEL in .env.local, then restart." }, { status: 503 });
  }
  return null;
}

/** Newline-delimited JSON. Closing the connection cancels the run. */
export function stream(request: Request, work: (signal: AbortSignal, send: (e: AgentEvent) => void) => Promise<void>) {
  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort());
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: AgentEvent) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
        } catch {
          abort.abort();
        }
      };
      try {
        await work(abort.signal, send);
      } catch (e) {
        console.error("[agent]", e);
        send({ type: "status", status: "failed", message: e instanceof Error ? e.message : "Request failed" });
      }
      try {
        controller.close();
      } catch {}
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
