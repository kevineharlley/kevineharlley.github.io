"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/themeMotionStore";

type RevealProps = {
  children: React.ReactNode;
  delay?: number;
};

// Fades + slides content in the first time it scrolls into view, respecting prefers-reduced-motion.
export function Reveal({ children, delay = 0 }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion) return;

    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      {
        threshold: 0.01,
        rootMargin: "0px 0px -16px 0px",
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion]);

  const isShown = reducedMotion || visible;

  return (
    <div
      ref={ref}
      className={
        reducedMotion
          ? undefined
          : `transition-all duration-400 ease-out ${
              isShown ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`
      }
      style={!reducedMotion && delay > 0 ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}
