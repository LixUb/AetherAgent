"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * GSAP entrance for panels: visible ones slide up in a short sequence, lower ones
 * fade in when scrolled to. Nothing is hidden in the server HTML, and numbers and
 * charts are never tweened, only the panel that holds them.
 */
export function Reveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let revert = () => {};
    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
      const el = ref.current;
      if (cancelled || !el) return;
      gsap.registerPlugin(ScrollTrigger);
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        if (el.getBoundingClientRect().top < window.innerHeight) {
          const order = [...document.querySelectorAll("[data-reveal]")].indexOf(el);
          gsap.from(el, { y: 12, duration: 0.4, delay: Math.min(order, 5) * 0.06, ease: "power2.out", clearProps: "transform" });
        } else {
          gsap.from(el, {
            autoAlpha: 0, y: 24, duration: 0.45, ease: "power2.out", clearProps: "all",
            scrollTrigger: { trigger: el, start: "top 92%", once: true },
          });
        }
      });
      revert = () => media.revert();
    });
    return () => {
      cancelled = true;
      revert();
    };
  }, []);

  return <div ref={ref} data-reveal className="min-w-0">{children}</div>;
}
