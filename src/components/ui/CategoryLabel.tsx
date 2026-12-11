import type { ReactNode } from "react";
import { ACCENT_TEXT, type Accent } from "@/lib/accent";

// Shared small mono subheading used to label grouped items within a section.
export function CategoryLabel({
  children,
  accent = "primary",
  as: Tag = "div",
}: {
  children: ReactNode;
  accent?: Accent;
  as?: "h3" | "div";
}) {
  return (
    <Tag className={`mb-3 text-xs font-semibold tracking-widest opacity-85 font-mono ${ACCENT_TEXT[accent]}`}>
      {children}
    </Tag>
  );
}
