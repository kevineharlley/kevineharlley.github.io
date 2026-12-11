"use client";

import { useEffect, useRef, useState } from "react";

export function useActiveSectionObserver(sectionIds: readonly string[]) {
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const intersectingMap = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    observerRef.current?.disconnect();
    intersectingMap.current.clear();

    const computeActive = () => {
      if (window.scrollY < window.innerHeight * 0.45) {
        setActiveSection(null);
        return;
      }

      if (
        sectionIds.length > 0 &&
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 48
      ) {
        setActiveSection(sectionIds[sectionIds.length - 1]);
        return;
      }

      let bestId: string | null = null;
      let bestRatio = 0;

      for (const id of sectionIds) {
        const ratio = intersectingMap.current.get(id) ?? 0;
        if (ratio > 0 && ratio >= bestRatio) {
          bestRatio = ratio;
          bestId = id;
        }
      }

      if (bestId) {
        setActiveSection(bestId);
      }
    };

    observerRef.current = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          intersectingMap.current.set(
            entry.target.id,
            entry.isIntersecting ? Math.max(entry.intersectionRatio, 0.01) : 0
          );
        }
        computeActive();
      },
      {
        rootMargin: "-18% 0px -65% 0px",
        threshold: [0, 0.05, 0.15],
      }
    );

    for (const id of sectionIds) {
      const element = document.getElementById(id);
      if (element) {
        observerRef.current.observe(element);
      }
    }

    const handleScroll = () => {
      if (window.scrollY < window.innerHeight * 0.45) {
        setActiveSection(null);
      } else if (
        sectionIds.length > 0 &&
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 48
      ) {
        setActiveSection(sectionIds[sectionIds.length - 1]);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => {
      observerRef.current?.disconnect();
      window.removeEventListener("scroll", handleScroll);
    };
  }, [sectionIds]);

  return activeSection;
}
