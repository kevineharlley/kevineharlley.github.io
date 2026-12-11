"use client";

import Image from "next/image";
import { useState } from "react";
import { ExperienceCard } from "@/components/ui/ExperienceCard";
import { PageSection } from "@/components/ui/PageSection";
import { SECTION_BY_ID, workExperiences } from "@/data";
import { ACCENT_CHIP_BORDER, ACCENT_TEXT } from "@/lib/accent";
import { chunkArray } from "@/lib/chunkArray";

export function WorkExperience() {
  const [activeId, setActiveId] = useState<string | null>(null);
  const rows = chunkArray(workExperiences, 3);

  return (
    <PageSection
      {...SECTION_BY_ID.Experience}
    >
      <div className="relative z-10 max-w-6xl mx-auto flex flex-col gap-6">
        {rows.map((row, rowIndex) => {
          const activeItemInRow = row.find((item) => item.id === activeId);
          const Icon = activeItemInRow?.icon;

          return (
            <div key={rowIndex} className="flex flex-col gap-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                {row.map((entry) => (
                  <ExperienceCard
                    key={entry.id}
                    {...entry}
                    isActive={activeId === entry.id}
                    panelId={`experience-drawer-${entry.id}`}
                    onToggle={() => setActiveId(activeId === entry.id ? null : entry.id)}
                  />
                ))}
              </div>

              {activeItemInRow && (
                <section
                  id={`experience-drawer-${activeItemInRow.id}`}
                  aria-label={`${activeItemInRow.company} — ${activeItemInRow.role} details`}
                  className={`hidden md:block w-full chip-card ${ACCENT_CHIP_BORDER[activeItemInRow.accent]} rounded-lg p-8 transition-all duration-300`}
                >
                  <div className="flex items-center gap-4 mb-4">
                    {activeItemInRow.logo ? (
                      <Image
                        src={activeItemInRow.logo}
                        alt={`${activeItemInRow.company} logo`}
                        width={36}
                        height={36}
                        className="max-w-9 max-h-9 object-contain"
                        unoptimized
                      />
                    ) : (
                      Icon && <Icon aria-hidden="true" className={`text-xl ${ACCENT_TEXT[activeItemInRow.accent]}`} />
                    )}
                    <h3 className={`text-lg font-semibold ${ACCENT_TEXT[activeItemInRow.accent]}`}>
                      {activeItemInRow.company} — {activeItemInRow.role}
                    </h3>
                  </div>
                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                    {activeItemInRow.details.map((item, i) => (
                      <li key={i} className="text-fg text-sm leading-relaxed flex gap-2">
                        <span aria-hidden="true" className={ACCENT_TEXT[activeItemInRow.accent]}>▸</span>
                        <span>{item}</span>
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
