import { Bell, Bot, Briefcase, LayoutDashboard, Newspaper, Search } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { NavLink } from "./nav-link";

// Unbuilt modules are shown as disabled, with the phase that delivers them.
const PAGES = [
  { label: "Market", icon: LayoutDashboard, href: "/" },
  { label: "Stock explorer", icon: Search, href: "/stocks" },
  { label: "News", icon: Newspaper, href: "/news" },
  { label: "AI research", icon: Bot, href: "/research" },
] as const;
const PLANNED = [
  { label: "Portfolio", icon: Briefcase, phase: 4 },
  { label: "Alerts", icon: Bell, phase: 4 },
];

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[220px_1fr]">
      <aside className="border-b border-line bg-surface md:border-r md:border-b-0">
        <p className="px-4 py-4 font-semibold tracking-tight">AetherAgent</p>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-2 pb-2 text-sm md:flex-col">
          <Suspense>
            {PAGES.map(({ label, icon: Icon, href }) => (
              <NavLink key={href} href={href}><Icon className="size-4" aria-hidden /> {label}</NavLink>
            ))}
          </Suspense>
          {PLANNED.map(({ label, icon: Icon, phase }) => (
            <span key={label} aria-disabled="true" className="flex shrink-0 items-center gap-2 px-3 py-2 text-muted">
              <Icon className="size-4" aria-hidden /> {label}
              <span className="ml-auto text-[10px]">Phase {phase}</span>
            </span>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 space-y-4 p-4 md:p-6">{children}</main>
    </div>
  );
}
