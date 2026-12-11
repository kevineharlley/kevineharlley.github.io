"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type RevealProps = {
  children: React.ReactNode;
  delay?: number;
};

function subscribeReducedMotion(callback: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

// Fades + slides content in the first time it scrolls into view, respecting prefers-reduced-motion.
export function Reveal({ children, delay = 0 }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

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
        rootMargin: "0px 0px -32px 0px",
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
          : `transition-all duration-700 ease-out ${
              isShown ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            }`
      }
      style={!reducedMotion && delay > 0 ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}
