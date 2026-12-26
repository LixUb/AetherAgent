"use client";

export function HistoryButton({ id, title }: { id: string; title: string }) {
  return (
    <button className="block w-full truncate text-left text-sm text-muted hover:text-fg" title={title}
      onClick={() => window.dispatchEvent(new CustomEvent("open-conversation", { detail: id }))}>
      {title}
    </button>
  );
}
