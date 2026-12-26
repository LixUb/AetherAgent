"use client";

import * as m from "motion/react-m";
import { useEffect, useState, type ReactNode } from "react";

let hydrated = false;

/** Page transition on client navigation only; the first load is shown immediately. */
export default function Template({ children }: { children: ReactNode }) {
  const [animate] = useState(() => typeof window !== "undefined" && hydrated);
  useEffect(() => {
    hydrated = true;
  }, []);
  return (
    <m.div className="space-y-4" initial={animate ? { opacity: 0, y: 6 } : false} animate={{ opacity: 1, y: 0 }}>
      {children}
    </m.div>
  );
}
