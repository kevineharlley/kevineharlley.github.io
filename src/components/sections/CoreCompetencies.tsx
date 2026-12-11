"use client";

import { useState } from "react";
import { CompetencyCard } from "@/components/ui/CompetencyCard";
import { PageSection } from "@/components/ui/PageSection";
import { competencyAreaMeta, competencyAreaOrder, coreCompetencies, SECTION_BY_ID } from "@/data";
import type { CompetencyArea } from "@/data/types";
import { ACCENT_CHIP_BORDER, ACCENT_TEXT } from "@/lib/accent";
import { chunkArray } from "@/lib/chunkArray";

export function CoreCompetencies() {
  const [activeArea, setActiveArea] = useState<CompetencyArea | null>(null);
  const rows = chunkArray(competencyAreaOrder, 3);

  return (
    <PageSection
      {...SECTION_BY_ID.Competencies}
    >
      <div className="relative z-10 max-w-6xl mx-auto flex flex-col gap-6">
        {rows.map((row, rowIndex) => {
          const isRowActive = activeArea !== null && row.includes(activeArea);
          const activeMeta = isRowActive && activeArea ? competencyAreaMeta[activeArea] : null;
          const activeSkills =
            isRowActive && activeArea
              ? coreCompetencies
                  .filter((c) => c.area === activeArea)
                  .sort((a, b) => b.level - a.level)
              : [];

          return (
            <div key={rowIndex} className="flex flex-col gap-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                {row.map((area) => {
                  const meta = competencyAreaMeta[area];
                  const skills = coreCompetencies.filter((c) => c.area === area);
                  return (
                    <CompetencyCard
                      key={area}
                      label={meta.label}
                      accent={meta.accent}
                      skills={skills}
                      isActive={activeArea === area}
                      panelId={`competency-drawer-${area}`}
                      onToggle={() => setActiveArea(activeArea === area ? null : area)}
                    />
                  );
                })}
              </div>

              {isRowActive && activeArea && activeMeta && (
                <section
                  id={`competency-drawer-${activeArea}`}
                  aria-label={`${activeMeta.label} all skills`}
                  className={`hidden md:block w-full chip-card ${ACCENT_CHIP_BORDER[activeMeta.accent]} rounded-lg p-8 transition-all duration-300`}
                >
                  <h3 className={`text-lg font-semibold mb-4 ${ACCENT_TEXT[activeMeta.accent]}`}>
                    {activeMeta.label} — All Skills
                  </h3>
                  <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3">
                    {activeSkills.map((skill) => (
                      <li
                        key={skill.id}
                        className="text-fg text-sm flex justify-between gap-2 border-b border-border-subtle pb-1"
                      >
                        <div className="flex gap-2">
                          <span aria-hidden="true" className={ACCENT_TEXT[activeMeta.accent]}>▸</span>
                          <span>{skill.name}</span>
                        </div>
                        <span className="text-fg-muted text-xs font-mono mt-0.5 shrink-0">
                          Lvl {skill.level}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          );
        })}
      </div>
    </PageSection>
  );
}
