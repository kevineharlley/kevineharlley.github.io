import { PageSection } from "@/components/ui/PageSection";
import { ProjectCard } from "@/components/ui/ProjectCard";
import { projects, SECTION_BY_ID } from "@/data";

export function Portfolio() {
  return (
    <PageSection
      {...SECTION_BY_ID.Portfolio}
    >
      <div className="relative z-10 max-w-6xl mx-auto">
        <div className="flex flex-col gap-6">
          {projects.map((project) => (
            <ProjectCard key={project.id} {...project} />
          ))}
        </div>
      </div>
    </PageSection>
  );
}
