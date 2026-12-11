import { AwardBadge } from "@/components/ui/AwardBadge";
import { CategoryLabel } from "@/components/ui/CategoryLabel";
import { EducationCard } from "@/components/ui/EducationCard";
import { PageSection } from "@/components/ui/PageSection";
import { awards, education, educationSectionLabels, SECTION_BY_ID } from "@/data";

export function Education() {
  return (
    <PageSection
      {...SECTION_BY_ID.Education}
    >
      <div className="relative z-10 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {education.map((entry) => (
            <EducationCard key={entry.id} {...entry} />
          ))}
        </div>
        <CategoryLabel as="h3" accent="quaternary">
          {educationSectionLabels.awardsCategory}
        </CategoryLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {awards.map((award) => (
            <AwardBadge key={award.id} {...award} />
          ))}
        </div>
      </div>
    </PageSection>
  );
}
