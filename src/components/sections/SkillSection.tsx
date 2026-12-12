import { SkillsGrid } from "@/components/sections/SkillsGrid";
import { PageSection } from "@/components/ui/PageSection";
import { SECTION_BY_ID } from "@/data/profile";

export function Skills() {
  return (
    <PageSection {...SECTION_BY_ID.Skills}>
      <div className="relative z-10 max-w-5xl mx-auto">
        <SkillsGrid />
      </div>
    </PageSection>
  );
}
