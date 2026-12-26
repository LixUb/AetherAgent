import type { ReactNode } from "react";
import { Reveal } from "./motion/reveal";

export function Panel({ title, note, action, children }: {
  title: string; note?: string; action?: ReactNode; children: ReactNode;
}) {
  return (
    <Reveal>
    <section aria-label={title} className="min-w-0 rounded-lg border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <h2 className="text-sm font-medium">{title}</h2>
          {note && <p className="text-xs text-muted">{note}</p>}
        </div>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
    </Reveal>
  );
}

export const Skeleton = ({ className = "h-40" }: { className?: string }) => (
  <div role="status" aria-label="Loading" className={`animate-pulse rounded-lg bg-surface motion-reduce:animate-none ${className}`} />
);

export const Message = ({ children }: { children: ReactNode }) => (
  <p className="py-6 text-center text-sm text-muted">{children}</p>
);
