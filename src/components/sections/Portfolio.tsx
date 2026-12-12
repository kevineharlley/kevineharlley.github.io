"use client";

import { useMemo, useState } from "react";
import { PageSection } from "@/components/ui/PageSection";
import { ProjectCard } from "@/components/ui/ProjectCard";
import { SECTION_BY_ID } from "@/data/profile";
import { projectDomainFilters, projects } from "@/data/projects";
import type { Accent, ProjectDomain } from "@/data/types";
import {
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_GLOW_TEXT,
  ACCENT_TEXT,
} from "@/lib/accent";

const FILTER_ACCENT: Record<"all" | ProjectDomain, Accent> = {
  all: "primary",
  "enterprise-cloud": "secondary",
  "silicon-signals": "primary",
  "web-spatial": "tertiary",
};

export function Portfolio() {
  const [activeDomain, setActiveDomain] = useState<"all" | ProjectDomain>("all");

  const filteredProjects = useMemo(() => {
    if (activeDomain === "all") return projects;
    return projects.filter((project) => project.domain === activeDomain);
  }, [activeDomain]);

  return (
    <PageSection {...SECTION_BY_ID.Portfolio}>
      <div className="relative z-10 max-w-5xl mx-auto space-y-6">
        <fieldset className="flex flex-wrap gap-2 border-0 p-0 m-0">
          <legend className="sr-only">Filter case studies by engineering domain</legend>
          {projectDomainFilters.map((filter) => {
            const count =
              filter.id === "all"
                ? projects.length
                : projects.filter((project) => project.domain === filter.id).length;
            const active = activeDomain === filter.id;
            const accent = FILTER_ACCENT[filter.id];

            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveDomain(filter.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-2 min-h-9 px-3.5 py-1.5 rounded-full text-xs tracking-wider border font-mono transition-all duration-200 cursor-pointer ${
                  active
                    ? `${ACCENT_BG_SOFT[accent]} ${ACCENT_BORDER[accent]} ${ACCENT_TEXT[accent]} ${ACCENT_GLOW_TEXT[accent]} font-semibold`
                    : "bg-transparent border-border-subtle text-fg-muted hover:text-fg-strong hover:border-fg-muted/60"
                }`}
              >
                <span>{filter.label}</span>
                <span className="tabular-telemetry opacity-80">{count}</span>
              </button>
            );
          })}
        </fieldset>

        <div className="grid grid-cols-1 gap-6">
          {filteredProjects.map((project) => (
            <ProjectCard key={project.id} {...project} />
          ))}
        </div>
      </div>
    </PageSection>
  );
}
