"use client";

import * as m from "motion/react-m";
import Link, { type LinkProps } from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function NavLink({ href, children }: { href: LinkProps<string>["href"] & string; children: ReactNode }) {
  const path = usePathname();
  const active = href === "/" ? path === "/" : path.startsWith(href);
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`flex shrink-0 items-center gap-2 rounded px-3 py-2 ${active ? "bg-raised" : "text-muted hover:text-fg"}`}>
      <m.span className="flex items-center gap-2" whileHover={{ x: 2 }} whileTap={{ scale: 0.97 }}>{children}</m.span>
    </Link>
  );
}
