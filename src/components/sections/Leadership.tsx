import { ExperienceNode } from "@/components/ui/ExperienceNode";
import { PageSection } from "@/components/ui/PageSection";
import { otherExperiences } from "@/data/otherExperience";
import { SECTION_BY_ID } from "@/data/profile";
import { ACCENT_TEXT } from "@/lib/accent";

export function Leadership() {
  return (
    <PageSection {...SECTION_BY_ID.Leadership}>
      <div className="relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {otherExperiences.map((exp) => {
            const Icon = exp.icon;
            return (
              <ExperienceNode
                key={exp.id}
                iconNode={
                  Icon ? (
                    <Icon aria-hidden="true" className={`text-sm ${ACCENT_TEXT[exp.accent]}`} />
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
    </PageSection>
  );
}
