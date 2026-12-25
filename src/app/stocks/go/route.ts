import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

export function GET(request: NextRequest) {
  const symbol = request.nextUrl.searchParams.get("symbol")?.toUpperCase() ?? "";
  redirect(/^[A-Z]{4}$/.test(symbol) ? `/stocks/${symbol}` : "/stocks");
}
