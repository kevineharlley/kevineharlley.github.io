"use client";

import { useId, useMemo, useState } from "react";
import { isSubModuleActive } from "@/components/ui/HardwareCalloutOverlay";
import { PageSection } from "@/components/ui/PageSection";
import { ProjectCard } from "@/components/ui/ProjectCard";
import { Reveal } from "@/components/ui/Reveal";
import {
  SchematicDisclosurePanel,
  SchematicDisclosureTrigger,
} from "@/components/ui/SchematicDisclosure";
import { SECTION_BY_ID } from "@/data/profile";
import { projectDomainFilters, projects } from "@/data/projects";
import type { Accent, ProjectDomain } from "@/data/types";
import {
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_GLOW_TEXT,
  ACCENT_TEXT,
} from "@/lib/accent";
import { setHoveredSubModule, useBrainDiveUi } from "@/lib/brainDiveStore";

const flagshipProjects = projects.filter((project) => project.tier === "flagship");
const supportingProjects = projects.filter((project) => project.tier === "supporting");

const FILTER_ACCENT: Record<"all" | ProjectDomain, Accent> = {
  all: "primary",
  "enterprise-cloud": "secondary",
  "silicon-signals": "primary",
  "web-spatial": "tertiary",
};

export function Portfolio() {
  const [activeDomain, setActiveDomain] = useState<"all" | ProjectDomain>("all");
  const [supportingOpen, setSupportingOpen] = useState(false);
  const supportingPanelId = useId();
  const { activeSubModule, hoveredSubModule } = useBrainDiveUi();

  const filteredProjects = useMemo(() => {
    if (activeDomain === "all") return flagshipProjects;
    return projects.filter((project) => project.domain === activeDomain);
  }, [activeDomain]);

  return (
    <PageSection {...SECTION_BY_ID.Portfolio}>
      <div className="relative z-10 space-y-6">
        <fieldset
          data-ui-surface
          className="pointer-events-auto inline-flex flex-wrap gap-2 border-0 p-2.5 sm:p-3 rounded-2xl chip-card"
        >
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
                    : "bg-surface/75 backdrop-blur-md border-border-subtle text-fg-muted hover:text-fg-strong hover:border-fg-muted/60"
                }`}
              >
                <span>{filter.label}</span>
                <span className="tabular-telemetry opacity-80">{count}</span>
              </button>
            );
          })}
        </fieldset>

        <div className="grid grid-cols-1 gap-6">
          {filteredProjects.map((project, index) => {
            const flagshipIdx = flagshipProjects.findIndex((p) => p.id === project.id);
            const subIdx = flagshipIdx >= 0 ? flagshipIdx : 5;
            return (
              <Reveal key={project.id} delay={index * 40}>
                <ProjectCard
                  {...project}
                  subModuleId={`occipital:${subIdx}`}
                  isSubActive={isSubModuleActive("occipital", subIdx, activeSubModule, hoveredSubModule)}
                  onSubMouseEnter={() =>
                    setHoveredSubModule({ regionId: "occipital", index: subIdx, source: "2d" })
                  }
                  onSubMouseLeave={() => setHoveredSubModule(null)}
                />
              </Reveal>
            );
          })}
        </div>

        {activeDomain === "all" && supportingProjects.length > 0 && (
          <div
            data-ui-surface
            data-sub-module="occipital:5"
            data-sub-active={
              isSubModuleActive("occipital", 5, activeSubModule, hoveredSubModule)
                ? "true"
                : undefined
            }
            onMouseEnter={() =>
              setHoveredSubModule({ regionId: "occipital", index: 5, source: "2d" })
            }
            onMouseLeave={() => setHoveredSubModule(null)}
            className="pointer-events-auto chip-card rounded-xl p-5 sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-fg-strong">
                  Supporting &amp; Earlier Builds
                </p>
                <p className="text-xs text-fg-muted">
                  Additional startup, capstone, and infrastructure delivery work (2017–2020).
                </p>
              </div>
              <SchematicDisclosureTrigger
                isOpen={supportingOpen}
                panelId={supportingPanelId}
                onToggle={() => setSupportingOpen((prev) => !prev)}
                accent="primary"
                closedLabel={`Supporting & Earlier Builds (${supportingProjects.length}) ↓`}
                openLabel="Hide Supporting Builds ↑"
              />
            </div>

            <SchematicDisclosurePanel
              id={supportingPanelId}
              isOpen={supportingOpen}
              ariaLabel="Supporting and earlier engineering builds"
              accent="primary"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                {supportingProjects.map((project) => (
                  <article
                    key={project.id}
                    className="border-t border-border-subtle pt-3.5 first:border-t-0 first:pt-0 md:[&:nth-child(2)]:border-t-0 md:[&:nth-child(2)]:pt-0 flex flex-col gap-2"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span
                        className={`text-[11px] font-mono font-semibold tracking-wider uppercase ${ACCENT_TEXT[project.accent]}`}
                      >
                        {project.domainLabel}
                      </span>
                      <span className="text-[11px] font-mono tabular-telemetry text-fg-muted">
                        {project.headlineMetric}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-semibold text-fg-strong leading-snug">
                        {project.title}
                      </h3>
                      <p className="text-xs text-fg-muted mt-0.5">{project.contextTag}</p>
                    </div>

                    <p className="text-sm sm:text-[15px] text-fg leading-relaxed">{project.outcome}</p>

                    <div className="mt-auto pt-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-mono text-fg-muted">
                        {project.stack.join(" · ")}
                      </span>
                      {project.linkHref && (
                        <a
                          href={project.linkHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`text-xs font-semibold inline-flex items-center gap-1 ${ACCENT_TEXT[project.accent]} hover:underline`}
                        >
                          <span>{project.linkText ?? "View"}</span>
                          <span aria-hidden="true">↗</span>
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </SchematicDisclosurePanel>
          </div>
        )}
      </div>
    </PageSection>
  );
}
