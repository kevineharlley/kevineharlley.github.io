import Image from "next/image";
import type { WorkExperience } from "@/data/workExperience";
import { ACCENT_BG_SOFT, ACCENT_BORDER, ACCENT_CHIP_BORDER, ACCENT_GLOW, ACCENT_TEXT } from "@/lib/accent";

interface ExperienceCardProps extends WorkExperience {
  isActive: boolean;
  panelId?: string;
  onToggle: () => void;
}

export function ExperienceCard({
  company,
  role,
  dateRange,
  summary,
  details,
  logo,
  icon: Icon,
  accent,
  isActive,
  panelId,
  onToggle,
}: ExperienceCardProps) {
  return (
    <div
      className={`chip-card ${ACCENT_CHIP_BORDER[accent]} ${ACCENT_GLOW[accent]} rounded-lg flex flex-col gap-3 p-6 text-left transition-all duration-300 w-full relative h-full`}
    >
      <div className="flex items-center gap-4">
        <div
          className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 border ${ACCENT_BORDER[accent]} ${ACCENT_BG_SOFT[accent]}`}
        >
          {logo ? (
            <Image
              src={logo}
              alt={`${company} logo`}
              width={36}
              height={36}
              className="max-w-9 max-h-9 object-contain"
              unoptimized
            />
          ) : (
            Icon && <Icon aria-hidden="true" className={`text-xl ${ACCENT_TEXT[accent]}`} />
          )}
        </div>
        <div>
          <h3 className="font-semibold text-fg-strong text-base">{company}</h3>
          <span className={`text-base font-medium mt-0.5 block ${ACCENT_TEXT[accent]}`}>{role}</span>
          {dateRange && <span className="text-sm text-fg-muted block">{dateRange}</span>}
        </div>
      </div>

      <p className="text-fg text-sm leading-relaxed mt-2">{summary}</p>

      {isActive && (
        <div className="mt-4 pt-4 border-t border-border-subtle md:hidden">
          <ul className="space-y-2">
            {details.map((item, i) => (
              <li key={i} className="text-fg text-sm leading-relaxed flex gap-2">
                <span aria-hidden="true" className={ACCENT_TEXT[accent]}>▸</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-auto pt-4">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isActive}
          aria-controls={panelId}
          className={`min-h-9 text-sm font-medium underline underline-offset-4 hover:opacity-80 transition-opacity cursor-pointer ${ACCENT_TEXT[accent]}`}
        >
          {isActive ? "Collapse ↑" : "View Details ↓"}
        </button>
      </div>
    </div>
  );
}
