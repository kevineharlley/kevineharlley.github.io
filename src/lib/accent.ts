export type Accent = "primary" | "secondary" | "tertiary" | "quaternary" | "quinary";

export const ACCENT_TEXT: Record<Accent, string> = {
  primary: "text-primary-fg",
  secondary: "text-secondary-fg",
  tertiary: "text-tertiary-fg",
  quaternary: "text-quaternary-fg",
  quinary: "text-quinary-fg",
};

export const ACCENT_BORDER: Record<Accent, string> = {
  primary: "border-primary",
  secondary: "border-secondary",
  tertiary: "border-tertiary",
  quaternary: "border-quaternary",
  quinary: "border-quinary",
};

export const ACCENT_BORDER_SOFT: Record<Accent, string> = {
  primary: "border-primary/25",
  secondary: "border-secondary/25",
  tertiary: "border-tertiary/25",
  quaternary: "border-quaternary/25",
  quinary: "border-quinary/25",
};

export const ACCENT_BG: Record<Accent, string> = {
  primary: "bg-primary",
  secondary: "bg-secondary",
  tertiary: "bg-tertiary",
  quaternary: "bg-quaternary",
  quinary: "bg-quinary",
};

export const ACCENT_BG_SOFT: Record<Accent, string> = {
  primary: "bg-primary-soft",
  secondary: "bg-secondary-soft",
  tertiary: "bg-tertiary-soft",
  quaternary: "bg-quaternary-soft",
  quinary: "bg-quinary-soft",
};

// Matches the border-color variants defined in globals.css (.chip-card-secondary / .chip-card-tertiary / .chip-card-quaternary / .chip-card-quinary)
export const ACCENT_CHIP_BORDER: Record<Accent, string> = {
  primary: "",
  secondary: "chip-card-secondary",
  tertiary: "chip-card-tertiary",
  quaternary: "chip-card-quaternary",
  quinary: "chip-card-quinary",
};

export const ACCENT_GLOW: Record<Accent, string> = {
  primary: "hover:shadow-lg hover:shadow-primary/25",
  secondary: "hover:shadow-lg hover:shadow-secondary/25",
  tertiary: "hover:shadow-lg hover:shadow-tertiary/25",
  quaternary: "hover:shadow-lg hover:shadow-quaternary/25",
  quinary: "hover:shadow-lg hover:shadow-quinary/25",
};

export const ACCENT_HOVER_BG: Record<Accent, string> = {
  primary: "hover:bg-primary",
  secondary: "hover:bg-secondary",
  tertiary: "hover:bg-tertiary",
  quaternary: "hover:bg-quaternary",
  quinary: "hover:bg-quinary",
};

export const ACCENT_GLOW_TEXT: Record<Accent, string> = {
  primary: "glow-primary",
  secondary: "glow-secondary",
  tertiary: "glow-tertiary",
  quaternary: "glow-quaternary",
  quinary: "glow-quinary",
};

export const ACCENT_PULSE_VAR: Record<Accent, string> = {
  primary: "[--glow-color:var(--color-primary)]",
  secondary: "[--glow-color:var(--color-secondary)]",
  tertiary: "[--glow-color:var(--color-tertiary)]",
  quaternary: "[--glow-color:var(--color-quaternary)]",
  quinary: "[--glow-color:var(--color-quinary)]",
};
