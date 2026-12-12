import type { IconType } from "react-icons";
import type { BrandTone, TechApplicationBadge } from "@/data/types";
import { ACCENT_CHIP_BORDER, type Accent } from "@/lib/accent";

const BRAND_TONE_HOVER_TEXT: Record<BrandTone, string> = {
  neutral: "group-hover:text-fg-strong",
  orange: "group-hover:text-orange-400 [[data-theme=light]_&]:group-hover:text-orange-700",
  blue: "group-hover:text-sky-400 [[data-theme=light]_&]:group-hover:text-sky-700",
  yellow: "group-hover:text-amber-300 [[data-theme=light]_&]:group-hover:text-amber-700",
  cyan: "group-hover:text-cyan-300 [[data-theme=light]_&]:group-hover:text-cyan-700",
  green: "group-hover:text-emerald-400 [[data-theme=light]_&]:group-hover:text-emerald-700",
  pink: "group-hover:text-pink-400 [[data-theme=light]_&]:group-hover:text-pink-700",
  red: "group-hover:text-rose-400 [[data-theme=light]_&]:group-hover:text-rose-700",
  purple: "group-hover:text-violet-400 [[data-theme=light]_&]:group-hover:text-violet-700",
  teal: "group-hover:text-teal-300 [[data-theme=light]_&]:group-hover:text-teal-700",
};

const ACCENT_HOVER_TEXT: Record<Accent, string> = {
  primary: "group-hover:text-primary-fg",
  secondary: "group-hover:text-secondary-fg",
  tertiary: "group-hover:text-tertiary-fg",
  quaternary: "group-hover:text-quaternary-fg",
  quinary: "group-hover:text-quinary-fg",
};

export interface SkillChipProps {
  icon: IconType;
  name: string;
  applicationBadge?: TechApplicationBadge;
  accent?: Accent;
  brandTone?: BrandTone;
}

export function SkillChip({
  icon: Icon,
  name,
  accent = "primary",
  brandTone,
}: SkillChipProps) {
  const iconHoverClass = brandTone
    ? BRAND_TONE_HOVER_TEXT[brandTone]
    : ACCENT_HOVER_TEXT[accent];

  return (
    <div
      data-ui-surface
      className={`pointer-events-auto group chip-card ${ACCENT_CHIP_BORDER[accent]} flex items-center gap-3 px-3.5 py-3 rounded-lg interactive-lift`}
    >
      {Icon && (
        <Icon
          aria-hidden="true"
          className={`text-lg shrink-0 text-fg-strong transition-colors duration-200 ${iconHoverClass}`}
        />
      )}
      <span className="text-sm font-medium text-fg-strong leading-snug">
        {name}
      </span>
    </div>
  );
}

export function SkillPill({
  icon: Icon,
  name,
  accent = "primary",
  brandTone,
}: SkillChipProps) {
  const iconHoverClass = brandTone
    ? BRAND_TONE_HOVER_TEXT[brandTone]
    : ACCENT_HOVER_TEXT[accent];

  return (
    <span
      data-ui-surface
      className="pointer-events-auto group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-border-subtle bg-surface/70 backdrop-blur-sm text-xs font-medium text-fg-strong transition-colors duration-150 hover:border-fg-muted/50"
    >
      {Icon && (
        <Icon
          aria-hidden="true"
          className={`text-xs shrink-0 text-fg-muted transition-colors duration-200 ${iconHoverClass}`}
        />
      )}
      <span>{name}</span>
    </span>
  );
}
