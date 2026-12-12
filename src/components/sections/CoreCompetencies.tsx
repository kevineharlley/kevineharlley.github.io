import { CompetencyCard } from "@/components/ui/CompetencyCard";
import { PageSection } from "@/components/ui/PageSection";
import { competencyPillars } from "@/data/coreCompetencies";
import { SECTION_BY_ID } from "@/data/profile";

export function CoreCompetencies() {
  return (
    <PageSection {...SECTION_BY_ID.Competencies}>
      <div className="relative z-10 max-w-5xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {competencyPillars.map((pillar) => (
            <CompetencyCard key={pillar.id} {...pillar} />
          ))}
        </div>
      </div>
    </PageSection>
  );
}
