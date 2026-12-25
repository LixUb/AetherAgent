import { Suspense } from "react";
import { IndexPanel, TrackedPanels } from "@/components/dashboard";
import { Skeleton } from "@/components/panel";

export default function MarketPage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">Market overview</h1>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <IndexPanel searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-72" />}>
        <TrackedPanels />
      </Suspense>
      <p className="text-xs text-muted">
        Not yet available: market capitalization, transaction value, sector performance, foreign flow and sentiment.
        For information only, not investment advice.
      </p>
    </>
  );
}
