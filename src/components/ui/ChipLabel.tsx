import type { ReactNode } from "react";
import { ACCENT_CHIP_BORDER, ACCENT_TEXT, type Accent } from "@/lib/accent";

export function ChipLabel({ children, accent = "primary" }: { children: ReactNode; accent?: Accent }) {
  return (
    <span
      className={`chip-card ${ACCENT_CHIP_BORDER[accent]} ${ACCENT_TEXT[accent]} inline-block rounded-sm px-3.5 py-1 mb-3 text-xs tracking-[0.2em] uppercase font-mono`}
    >
      {children}
    </span>
  );
}
