"use client";

import { Navbar } from "@/components/sections/Navbar";
import type { SectionMeta } from "@/data/types";

export function NavigationWrapper({ sections }: { sections: readonly SectionMeta[] }) {
  return <Navbar sections={sections} />;
}
