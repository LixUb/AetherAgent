export function Stats({ items }: { items: [label: string, value: string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="truncate font-mono text-sm">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Source({ source, mock, fetchedAt }: { source: string; mock: boolean; fetchedAt: string }) {
  return (
    <p className={`text-xs ${mock ? "text-warn" : "text-muted"}`}>
      {mock ? "MOCK DATA, not real market information" : `Delayed data · ${source}`} · fetched {fetchedAt}
    </p>
  );
}
