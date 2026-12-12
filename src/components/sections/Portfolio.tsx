"use client";

import { useId, useState } from "react";
import { isSubModuleActive } from "@/components/ui/HardwareCalloutOverlay";
import { PageSection } from "@/components/ui/PageSection";
import { ProjectCard } from "@/components/ui/ProjectCard";
import { Reveal } from "@/components/ui/Reveal";
import {
  SchematicDisclosurePanel,
  SchematicDisclosureTrigger,
} from "@/components/ui/SchematicDisclosure";
import { SECTION_BY_ID } from "@/data/profile";
import { projects } from "@/data/projects";
import { ACCENT_TEXT } from "@/lib/accent";
import { setHoveredSubModule, useBrainDiveUi } from "@/lib/brainDiveStore";

const flagshipProjects = projects.filter((project) => project.tier === "flagship");
const supportingProjects = projects.filter((project) => project.tier === "supporting");

export function Portfolio() {
  const [supportingOpen, setSupportingOpen] = useState(false);
  const supportingPanelId = useId();
  const { activeSubModule, hoveredSubModule } = useBrainDiveUi();

  return (
    <PageSection {...SECTION_BY_ID.Portfolio}>
      <div className="relative z-10 space-y-6">
        <div className="grid grid-cols-1 gap-6">
          {flagshipProjects.map((project, index) => (
            <Reveal key={project.id} delay={index * 40}>
              <ProjectCard
                {...project}
                subModuleId={`occipital:${index}`}
                isSubActive={isSubModuleActive("occipital", index, activeSubModule, hoveredSubModule)}
                onSubMouseEnter={() =>
                  setHoveredSubModule({ regionId: "occipital", index, source: "2d" })
                }
                onSubMouseLeave={() => setHoveredSubModule(null)}
              />
            </Reveal>
          ))}
        </div>

        {supportingProjects.length > 0 && (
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
            className="pointer-events-auto chip-card rounded-xl p-4 sm:p-5"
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

                    <p className="text-sm text-fg leading-relaxed">{project.outcome}</p>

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
