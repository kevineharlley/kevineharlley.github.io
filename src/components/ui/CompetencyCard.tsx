import { ACCENT_CHIP_BORDER, ACCENT_TEXT, type Accent } from "@/lib/accent";
import type { CoreCompetency } from "@/data/types";

export function CompetencyCard({
  label,
  accent,
  skills,
  isActive,
  panelId,
  onToggle,
}: {
  label: string;
  accent: Accent;
  skills: CoreCompetency[];
  isActive: boolean;
  panelId?: string;
  onToggle: () => void;
}) {
  const sortedSkills = [...skills].sort((a, b) => b.level - a.level);
  const displayedSkills = sortedSkills.slice(0, 4);

  return (
    <div className={`chip-card ${ACCENT_CHIP_BORDER[accent]} rounded-lg p-6 flex flex-col gap-3 relative h-full`}>
      <h3 className={`text-sm font-semibold tracking-wide ${ACCENT_TEXT[accent]}`}>{label}</h3>

      {/* Desktop preview (top 4) & Mobile collapsed preview */}
      <ul className={`space-y-1.5 transition-all duration-300 ${isActive ? "hidden md:block" : "block"}`}>
        {displayedSkills.map((skill) => (
          <li key={skill.id} className="text-fg text-sm flex gap-2">
            <span aria-hidden="true" className={ACCENT_TEXT[accent]}>▸</span>
            <span>{skill.name}</span>
          </li>
        ))}
      </ul>

      {/* Mobile expanded view (all skills) */}
      {isActive && (
        <ul className="space-y-1.5 transition-all duration-300 md:hidden">
          {sortedSkills.map((skill) => (
            <li key={skill.id} className="text-fg text-sm flex justify-between gap-2 border-b border-border-subtle pb-1">
              <div className="flex gap-2">
                <span aria-hidden="true" className={ACCENT_TEXT[accent]}>▸</span>
                <span>{skill.name}</span>
              </div>
              <span className="text-fg-muted text-xs font-mono shrink-0">Lvl {skill.level}</span>
            </li>
          ))}
        </ul>
      )}

      {skills.length > 4 && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isActive}
          aria-controls={panelId}
          className={`mt-auto pt-2 min-h-9 text-sm font-medium underline underline-offset-4 hover:opacity-80 transition-opacity self-start cursor-pointer ${ACCENT_TEXT[accent]}`}
        >
          {isActive ? "Show Less ↑" : `View All (${skills.length}) ↓`}
        </button>
      )}
    </div>
  );
}
