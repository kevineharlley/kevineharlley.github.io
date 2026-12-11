import type { IconType } from "react-icons";
import type { BrandTone } from "@/data/types";
import { ACCENT_BG, ACCENT_CHIP_BORDER, ACCENT_TEXT, type Accent } from "@/lib/accent";

const MAX_SKILL_LEVEL = 5;

const BRAND_TONE_TEXT: Record<BrandTone, string> = {
  neutral: "text-fg-strong",
  orange: "text-orange-400 [[data-theme=light]_&]:text-orange-700",
  blue: "text-sky-400 [[data-theme=light]_&]:text-sky-700",
  yellow: "text-amber-300 [[data-theme=light]_&]:text-amber-700",
  cyan: "text-cyan-300 [[data-theme=light]_&]:text-cyan-700",
  green: "text-emerald-400 [[data-theme=light]_&]:text-emerald-700",
  pink: "text-pink-400 [[data-theme=light]_&]:text-pink-700",
  red: "text-rose-400 [[data-theme=light]_&]:text-rose-700",
  purple: "text-violet-400 [[data-theme=light]_&]:text-violet-700",
  teal: "text-teal-300 [[data-theme=light]_&]:text-teal-700",
};

export function SkillChip({
  icon: Icon,
  name,
  level,
  accent = "primary",
  brandTone,
}: {
  icon: IconType;
  name: string;
  level: number;
  accent?: Accent;
  brandTone?: BrandTone;
}) {
  const iconColorClass = brandTone ? BRAND_TONE_TEXT[brandTone] : ACCENT_TEXT[accent];

  return (
    <div
      className={`chip-card ${ACCENT_CHIP_BORDER[accent]} flex flex-col items-center gap-2 p-5 rounded-lg interactive-lift`}
    >
      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: MAX_SKILL_LEVEL }).map((_, i) => (
          <span
            key={i}
            className={`block w-3.5 h-2 rounded-xs ${
              i < level ? ACCENT_BG[accent] : "bg-surface-inset"
            }`}
          />
        ))}
      </div>
      <span className="sr-only">
        Proficiency {level} of {MAX_SKILL_LEVEL}
      </span>
      {Icon && <Icon aria-hidden="true" className={`text-3xl ${iconColorClass} drop-shadow-sm`} />}
      <span className="text-sm font-medium text-center text-fg-strong leading-tight">{name}</span>
    </div>
  );
}
