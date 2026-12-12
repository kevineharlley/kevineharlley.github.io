import { ExperienceCard } from "@/components/ui/ExperienceCard";
import { PageSection } from "@/components/ui/PageSection";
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

export function WorkExperience() {
  return (
    <PageSection {...SECTION_BY_ID.Experience}>
      <div className="relative z-10 max-w-5xl mx-auto">
        {/* Upfront KPI telemetry strip */}
        <div
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-9"
          aria-label="Career impact key performance indicators"
        >
          {experienceKpis.map((kpi) => (
            <div
              key={kpi.id}
              className={`chip-card ${ACCENT_CHIP_BORDER[kpi.accent]} rounded-lg px-3.5 py-3 flex flex-col justify-between gap-1`}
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

        {/* Weighted Chronological Circuit-Bus Timeline */}
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute left-[11px] sm:left-[15px] top-4 bottom-4 w-px bg-border-subtle"
          />
          <div className="flex flex-col gap-5">
            {workExperiences.map((entry) => {
              const isPrimary = entry.tier === "primary";
              const { icon: Icon, ...cardProps } = entry;
              const iconNode = Icon ? (
                <Icon
                  aria-hidden="true"
                  className={`${isPrimary ? "text-lg" : "text-base"} ${ACCENT_TEXT[entry.accent]}`}
                />
              ) : undefined;
              return (
                <div key={entry.id} className="relative flex items-stretch gap-4 sm:gap-6">
                  <div className="w-6 sm:w-8 shrink-0 flex justify-center pt-6 relative z-10">
                    {isPrimary ? (
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 rounded-full flex items-center justify-center border-2 bg-surface ${ACCENT_BORDER[entry.accent]} ${ACCENT_BG_SOFT[entry.accent]} pulse-node ${ACCENT_PULSE_VAR[entry.accent]}`}
                      >
                        <span className={`w-2 h-2 rounded-full ${ACCENT_BG[entry.accent]}`} />
                      </span>
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`w-3.5 h-3.5 mt-0.5 rounded-full border bg-surface ${ACCENT_BORDER[entry.accent]}`}
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <ExperienceCard {...cardProps} iconNode={iconNode} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </PageSection>
  );
}
