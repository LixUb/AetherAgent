"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

// Animation features load after the page is interactive.
const features = () => import("./features").then((m) => m.default);

/** Motion honours the user's reduced-motion setting everywhere below. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={features} strict>
      <MotionConfig reducedMotion="user" transition={{ duration: 0.18, ease: "easeOut" }}>{children}</MotionConfig>
    </LazyMotion>
  );
}
