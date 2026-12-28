import { poll } from "@/lib/bot";

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Forbidden", { status: 403 });
  }
  return new Response(null, { status: (await poll()) ? 200 : 204 });
}
