"use client";

import { AwardBadge } from "@/components/ui/AwardBadge";
import { CategoryLabel } from "@/components/ui/CategoryLabel";
import { EducationCard } from "@/components/ui/EducationCard";
import { ExperienceNode } from "@/components/ui/ExperienceNode";
import { isSubModuleActive } from "@/components/ui/HardwareCalloutOverlay";
import { PageSection } from "@/components/ui/PageSection";
import { awards } from "@/data/awards";
import { education } from "@/data/education";
import { otherExperiences } from "@/data/otherExperience";
import { educationSectionLabels, SECTION_BY_ID } from "@/data/profile";
import { ACCENT_TEXT } from "@/lib/accent";
import { setHoveredSubModule, useBrainDiveUi } from "@/lib/brainDiveStore";

const orderedEducation = [...education].reverse();

export function Education() {
  const { activeSubModule, hoveredSubModule } = useBrainDiveUi();

  return (
    <PageSection {...SECTION_BY_ID.Education}>
      <div className="relative z-10 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {orderedEducation.map((entry, index) => (
            <EducationCard
              key={entry.id}
              {...entry}
              subModuleId={`hippocampus:${index}`}
              isSubActive={isSubModuleActive("hippocampus", index, activeSubModule, hoveredSubModule)}
              onSubMouseEnter={() =>
                setHoveredSubModule({ regionId: "hippocampus", index, source: "2d" })
              }
              onSubMouseLeave={() => setHoveredSubModule(null)}
            />
          ))}
        </div>

        <div
          data-sub-module="hippocampus:3"
          data-sub-accent="secondary"
          data-sub-active={
            isSubModuleActive("hippocampus", 3, activeSubModule, hoveredSubModule)
              ? "true"
              : undefined
          }
          onMouseEnter={() =>
            setHoveredSubModule({ regionId: "hippocampus", index: 3, source: "2d" })
          }
          onMouseLeave={() => setHoveredSubModule(null)}
          className="space-y-4 rounded-xl p-2 -m-2"
        >
          <div
            data-ui-surface
            className="pointer-events-auto inline-block rounded-lg px-2.5 py-1 -mx-2.5 neural-readability-scrim"
          >
            <CategoryLabel as="h3" accent="secondary">
              {educationSectionLabels.leadershipCategory}
            </CategoryLabel>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            {otherExperiences.map((exp) => {
              const Icon = exp.icon;
              return (
                <ExperienceNode
                  key={exp.id}
                  iconNode={
                    Icon ? (
                      <Icon
                        aria-hidden="true"
                        className={`text-sm ${ACCENT_TEXT[exp.accent]}`}
                      />
                    ) : undefined
                  }
                  title={exp.title}
                  subtitle={exp.subtitle}
                  description={exp.description}
                  details={exp.details}
                  accent={exp.accent}
                />
              );
            })}
          </div>
        </div>

        <div
          data-sub-module="hippocampus:4"
          data-sub-accent="tertiary"
          data-sub-active={
            isSubModuleActive("hippocampus", 4, activeSubModule, hoveredSubModule)
              ? "true"
              : undefined
          }
          onMouseEnter={() =>
            setHoveredSubModule({ regionId: "hippocampus", index: 4, source: "2d" })
          }
          onMouseLeave={() => setHoveredSubModule(null)}
          className="space-y-4 rounded-xl p-2 -m-2"
        >
          <div
            data-ui-surface
            className="pointer-events-auto inline-block rounded-lg px-2.5 py-1 -mx-2.5 neural-readability-scrim"
          >
            <CategoryLabel as="h3" accent="tertiary">
              {educationSectionLabels.awardsCategory}
            </CategoryLabel>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {awards.map((award) => (
              <AwardBadge key={award.id} {...award} />
            ))}
          </div>
        </div>
      </div>
    </PageSection>
  );
}
