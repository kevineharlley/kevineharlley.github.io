"use client";

import { useId, useState } from "react";
import { ExperienceCard } from "@/components/ui/ExperienceCard";
import { isSubModuleActive } from "@/components/ui/HardwareCalloutOverlay";
import { PageSection } from "@/components/ui/PageSection";
import { Reveal } from "@/components/ui/Reveal";
import {
  SchematicDisclosurePanel,
  SchematicDisclosureTrigger,
} from "@/components/ui/SchematicDisclosure";
import { SECTION_BY_ID } from "@/data/profile";
import { experienceKpis, workExperiences } from "@/data/workExperience";
import {
  ACCENT_BG,
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_CHIP_BORDER,
  ACCENT_PULSE_VAR,
  ACCENT_TEXT,
} from "@/lib/accent";
import { setHoveredSubModule, useBrainDiveUi } from "@/lib/brainDiveStore";

const primaryExperiences = workExperiences.filter((entry) => entry.tier === "primary");
const foundationExperiences = workExperiences.filter(
  (entry) => entry.tier === "foundation"
);

export function WorkExperience() {
  const [foundationOpen, setFoundationOpen] = useState(false);
  const foundationPanelId = useId();
  const { activeSubModule, hoveredSubModule } = useBrainDiveUi();

  return (
    <PageSection {...SECTION_BY_ID.Experience}>
      <div className="relative z-10 space-y-8">
        {/* Upfront KPI telemetry strip */}
        <div
          data-sub-module="frontal:0"
          data-sub-accent="secondary"
          data-sub-active={
            isSubModuleActive("frontal", 0, activeSubModule, hoveredSubModule) ? "true" : undefined
          }
          onMouseEnter={() =>
            setHoveredSubModule({ regionId: "frontal", index: 0, source: "2d" })
          }
          onMouseLeave={() => setHoveredSubModule(null)}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 rounded-xl p-1 -m-1"
          aria-label="Career impact key performance indicators"
        >
          {experienceKpis.map((kpi) => (
            <div
              key={kpi.id}
              data-ui-surface
              className={`pointer-events-auto chip-card ${ACCENT_CHIP_BORDER[kpi.accent]} rounded-lg px-4 py-3.5 flex flex-col justify-between gap-1`}
            >
              <span
                className={`text-lg sm:text-xl font-semibold tracking-tight font-mono tabular-telemetry ${ACCENT_TEXT[kpi.accent]}`}
              >
                {kpi.value}
              </span>
              <span className="text-xs text-fg-muted leading-snug">{kpi.label}</span>
            </div>
          ))}
        </div>

        {/* Weighted Chronological Circuit-Bus Timeline (Primary Impact) */}
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute left-[11px] sm:left-[15px] top-4 bottom-4 w-px bg-border-subtle"
          />
          <div className="flex flex-col gap-5">
            {primaryExperiences.map((entry, index) => {
              const subIdx = index + 1;
              const { icon: Icon, ...cardProps } = entry;
              const iconNode = Icon ? (
                <Icon
                  aria-hidden="true"
                  className={`text-lg ${ACCENT_TEXT[entry.accent]}`}
                />
              ) : undefined;
              return (
                <Reveal key={entry.id} delay={index * 40}>
                  <div className="relative flex items-stretch gap-4 sm:gap-6">
                    <div className="w-6 sm:w-8 shrink-0 flex justify-center pt-6 relative z-10">
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 rounded-full flex items-center justify-center border-2 bg-surface ${ACCENT_BORDER[entry.accent]} ${ACCENT_BG_SOFT[entry.accent]} pulse-node ${ACCENT_PULSE_VAR[entry.accent]}`}
                      >
                        <span className={`w-2 h-2 rounded-full ${ACCENT_BG[entry.accent]}`} />
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <ExperienceCard
                        {...cardProps}
                        iconNode={iconNode}
                        subModuleId={`frontal:${subIdx}`}
                        isSubActive={isSubModuleActive(
                          "frontal",
                          subIdx,
                          activeSubModule,
                          hoveredSubModule
                        )}
                        onSubMouseEnter={() =>
                          setHoveredSubModule({ regionId: "frontal", index: subIdx, source: "2d" })
                        }
                        onSubMouseLeave={() => setHoveredSubModule(null)}
                      />
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>

        {/* Earlier Foundation Roles (2014–2019) */}
        {foundationExperiences.length > 0 && (
          <div
            data-ui-surface
            data-sub-module="frontal:4"
            data-sub-active={
              isSubModuleActive("frontal", 4, activeSubModule, hoveredSubModule) ? "true" : undefined
            }
            onMouseEnter={() =>
              setHoveredSubModule({ regionId: "frontal", index: 4, source: "2d" })
            }
            onMouseLeave={() => setHoveredSubModule(null)}
            className="pointer-events-auto chip-card rounded-xl p-5 sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-fg-strong">
                  Earlier Engineering &amp; Research Foundation
                </p>
                <p className="text-xs text-fg-muted">
                  Consulting, broadcast media, IT governance, and EEG research roles (2014–2019).
                </p>
              </div>
              <SchematicDisclosureTrigger
                isOpen={foundationOpen}
                panelId={foundationPanelId}
                onToggle={() => setFoundationOpen((prev) => !prev)}
                accent="tertiary"
                closedLabel={`Earlier Foundation (2014–2019 · ${foundationExperiences.length} roles) ↓`}
                openLabel="Hide Foundation Roles ↑"
              />
            </div>

            <SchematicDisclosurePanel
              id={foundationPanelId}
              isOpen={foundationOpen}
              ariaLabel="Earlier engineering and research foundation roles"
              accent="tertiary"
            >
              <div className="divide-y divide-border-subtle">
                {foundationExperiences.map((entry) => (
                  <div
                    key={entry.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex flex-col gap-1.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <h3 className="text-sm font-semibold text-fg-strong">
                          {entry.company}
                        </h3>
                        <span className={`text-sm font-medium ${ACCENT_TEXT[entry.accent]}`}>
                          {entry.role}
                        </span>
                      </div>
                      {entry.dateRange && (
                        <span className="text-xs font-mono tabular-telemetry text-fg-muted shrink-0">
                          {entry.dateRange}
                        </span>
                      )}
                    </div>
                    {entry.kpis && entry.kpis.length > 0 && (
                      <p className="text-xs font-mono tabular-telemetry text-fg-muted">
                        {entry.kpis.join(" · ")}
                      </p>
                    )}
                    <p className="text-sm text-fg leading-relaxed">{entry.summary}</p>
                  </div>
                ))}
              </div>
            </SchematicDisclosurePanel>
          </div>
        )}
      </div>
    </PageSection>
  );
}
