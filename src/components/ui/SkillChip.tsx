import type { IconType } from "react-icons";
import type { BrandTone, TechApplicationBadge } from "@/data/types";
import {
  ACCENT_BG_SOFT,
  ACCENT_BORDER_SOFT,
  ACCENT_CHIP_BORDER,
  ACCENT_TEXT,
  type Accent,
} from "@/lib/accent";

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
  applicationBadge,
  accent = "primary",
  brandTone,
}: {
  icon: IconType;
  name: string;
  applicationBadge: TechApplicationBadge;
  accent?: Accent;
  brandTone?: BrandTone;
}) {
  const iconColorClass = brandTone ? BRAND_TONE_TEXT[brandTone] : ACCENT_TEXT[accent];

  return (
    <div
      className={`chip-card ${ACCENT_CHIP_BORDER[accent]} flex items-center gap-3 p-3.5 rounded-lg interactive-lift`}
    >
      <div className="w-9 h-9 rounded-md bg-surface-inset/50 border border-border-subtle flex items-center justify-center shrink-0">
        {Icon && <Icon aria-hidden="true" className={`text-xl ${iconColorClass}`} />}
      </div>
      <div className="min-w-0 flex flex-col gap-1">
        <span className="text-sm font-medium text-fg-strong leading-tight truncate">
          {name}
        </span>
        <span
          className={`self-start text-[10px] font-mono tracking-wider uppercase px-1.5 py-0.5 rounded-xs border ${ACCENT_BORDER_SOFT[accent]} ${ACCENT_BG_SOFT[accent]} ${ACCENT_TEXT[accent]} leading-none`}
        >
          {applicationBadge}
        </span>
      </div>
    </div>
  );
}
