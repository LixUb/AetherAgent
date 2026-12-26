"use client";

import { ReactLenis, type LenisRef } from "lenis/react";
import { useEffect, useRef } from "react";
import "lenis/dist/lenis.css";

/**
 * Lenis is driven by GSAP's ticker so ScrollTrigger and scrolling share one clock.
 * GSAP is loaded after the page is interactive. Reduced motion keeps native scrolling.
 */
export function SmoothScroll() {
  const ref = useRef<LenisRef>(null);

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
      const lenis = ref.current?.lenis;
      if (cancelled || !lenis) return;
      gsap.registerPlugin(ScrollTrigger);
      const tick = (seconds: number) => lenis.raf(seconds * 1000);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      cleanup = () => {
        gsap.ticker.remove(tick);
        lenis.off("scroll", ScrollTrigger.update);
      };
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  return <ReactLenis root ref={ref} options={{ autoRaf: false, allowNestedScroll: true, respectReducedMotion: true }} />;
}
