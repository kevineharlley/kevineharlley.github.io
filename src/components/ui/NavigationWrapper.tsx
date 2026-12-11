"use client";

import { useMemo } from "react";
import { Navbar } from "@/components/sections/Navbar";
import type { SectionMeta } from "@/data/types";
import { useActiveSectionObserver } from "@/hooks/useActiveSectionObserver";

export function NavigationWrapper({ sections }: { sections: readonly SectionMeta[] }) {
  const sectionIds = useMemo(() => sections.map((s) => s.id), [sections]);
  const activeSection = useActiveSectionObserver(sectionIds);
  return <Navbar sections={sections} activeSection={activeSection} />;
}
