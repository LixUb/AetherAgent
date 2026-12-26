import { Bell, Bot, Briefcase, LayoutDashboard, Newspaper, Search, Star } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { Account } from "./account";
import { NavLink } from "./nav-link";

const PAGES = [
  { label: "Market", icon: LayoutDashboard, href: "/" },
  { label: "Stock explorer", icon: Search, href: "/stocks" },
  { label: "News", icon: Newspaper, href: "/news" },
  { label: "AI research", icon: Bot, href: "/research" },
  { label: "Watchlists", icon: Star, href: "/watchlists" },
  { label: "Portfolio", icon: Briefcase, href: "/portfolio" },
  { label: "Alerts", icon: Bell, href: "/alerts" },
] as const;
export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[220px_1fr]">
      <aside aria-label="Navigation" className="border-b border-line bg-surface md:border-r md:border-b-0">
        <p className="px-4 py-4 font-semibold tracking-tight">AetherAgent</p>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-2 pb-2 text-sm md:flex-col">
          <Suspense>
            {PAGES.map(({ label, icon: Icon, href }) => (
              <NavLink key={href} href={href}><Icon className="size-4" aria-hidden /> {label}</NavLink>
            ))}
          </Suspense>
        </nav>
        <Suspense><Account /></Suspense>
      </aside>
      <main id="main" tabIndex={-1} className="min-w-0 space-y-4 p-4 md:p-6">{children}</main>
    </div>
  );
}
