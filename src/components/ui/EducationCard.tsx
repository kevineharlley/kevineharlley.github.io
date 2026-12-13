import { FaGraduationCap } from "react-icons/fa";
import type { EducationEntry } from "@/data/types";
import { ACCENT_BG_SOFT, ACCENT_BORDER, ACCENT_CHIP_BORDER, ACCENT_TEXT } from "@/lib/accent";

export interface EducationCardProps extends EducationEntry {
  subModuleId?: string;
  isSubActive?: boolean;
  onSubMouseEnter?: () => void;
  onSubMouseLeave?: () => void;
}

export function EducationCard({
  institution,
  degree,
  field,
  focus,
  graduationYear,
  accent,
  icon: Icon,
  subModuleId,
  isSubActive = false,
  onSubMouseEnter,
  onSubMouseLeave,
}: EducationCardProps) {
  return (
    <div
      data-ui-surface
      data-sub-module={subModuleId}
      data-sub-active={isSubActive ? "true" : undefined}
      onMouseEnter={onSubMouseEnter}
      onMouseLeave={onSubMouseLeave}
      className={`pointer-events-auto chip-card ${ACCENT_CHIP_BORDER[accent]} rounded-xl p-6 sm:p-7 flex flex-col items-center text-center gap-3`}
    >
      <div
        className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 border ${ACCENT_BORDER[accent]} ${ACCENT_BG_SOFT[accent]}`}
      >
        {Icon ? (
          <Icon aria-hidden="true" className={`text-xl ${ACCENT_TEXT[accent]}`} />
        ) : (
          <FaGraduationCap aria-hidden="true" className={`text-xl ${ACCENT_TEXT[accent]}`} />
        )}
      </div>
      <div className="flex flex-col flex-1">
        <h3 className="font-semibold text-fg-strong text-base sm:text-lg">{institution}</h3>
        <p className={`text-sm sm:text-[15px] font-medium mt-1 ${ACCENT_TEXT[accent]}`}>{degree}</p>
        <p className="text-fg-muted text-sm sm:text-[15px] mt-1">
          {field}
          {focus ? ` — ${focus}` : ""}
        </p>
        <span className={`text-sm font-mono ${ACCENT_TEXT[accent]} opacity-80 block mt-auto pt-2`}>
          {graduationYear}
        </span>
      </div>
    </div>
  );
}
