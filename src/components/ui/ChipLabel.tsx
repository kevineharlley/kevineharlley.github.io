import type { ReactNode } from "react";
import {
  ACCENT_BG_SOFT,
  ACCENT_BORDER_SOFT,
  ACCENT_TEXT,
  type Accent,
} from "@/lib/accent";

export function ChipLabel({
  children,
  accent = "primary",
}: {
  children: ReactNode;
  accent?: Accent;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 mb-3 text-xs tracking-[0.16em] uppercase font-mono ${ACCENT_BORDER_SOFT[accent]} ${ACCENT_BG_SOFT[accent]} ${ACCENT_TEXT[accent]}`}
    >
      {children}
    </span>
  );
}
