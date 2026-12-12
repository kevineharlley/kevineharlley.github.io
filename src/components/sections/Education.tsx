import { AwardBadge } from "@/components/ui/AwardBadge";
import { CategoryLabel } from "@/components/ui/CategoryLabel";
import { EducationCard } from "@/components/ui/EducationCard";
import { ExperienceNode } from "@/components/ui/ExperienceNode";
import { PageSection } from "@/components/ui/PageSection";
import { awards } from "@/data/awards";
import { education } from "@/data/education";
import { otherExperiences } from "@/data/otherExperience";
import { educationSectionLabels, SECTION_BY_ID } from "@/data/profile";
import { ACCENT_TEXT } from "@/lib/accent";

export function Education() {
  return (
    <PageSection {...SECTION_BY_ID.Education}>
      <div className="relative z-10 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {education.map((entry) => (
            <EducationCard key={entry.id} {...entry} />
          ))}
        </div>

        <div className="space-y-4">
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

        <div className="space-y-4">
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
