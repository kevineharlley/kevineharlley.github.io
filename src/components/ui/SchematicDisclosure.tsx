"use client";

import type { ReactNode } from "react";
import {
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_BORDER_SOFT,
  ACCENT_TEXT,
  type Accent,
} from "@/lib/accent";

const ACCENT_HOVER_BORDER: Record<Accent, string> = {
  primary: "hover:border-primary",
  secondary: "hover:border-secondary",
  tertiary: "hover:border-tertiary",
  quaternary: "hover:border-quaternary",
  quinary: "hover:border-quinary",
};

export interface SchematicDisclosureTriggerProps {
  isOpen: boolean;
  panelId: string;
  onToggle: () => void;
  accent: Accent;
  openLabel?: string;
  closedLabel?: string;
}

export function SchematicDisclosureTrigger({
  isOpen,
  panelId,
  onToggle,
  accent,
  openLabel = "Hide Spec",
  closedLabel = "Inspect Spec",
}: SchematicDisclosureTriggerProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      aria-controls={panelId}
      className={`inline-flex items-center gap-2 px-3 py-1.5 min-h-8 rounded border font-mono text-[0.68rem] tracking-[0.14em] uppercase transition-colors duration-150 cursor-pointer ${
        isOpen
          ? `${ACCENT_BORDER[accent]} ${ACCENT_BG_SOFT[accent]} ${ACCENT_TEXT[accent]}`
          : `${ACCENT_BORDER_SOFT[accent]} bg-surface-inset/70 ${ACCENT_TEXT[accent]} ${ACCENT_HOVER_BORDER[accent]}`
      }`}
    >
      <span aria-hidden="true" className="text-xs leading-none">
        {isOpen ? "−" : "+"}
      </span>
      <span>{isOpen ? openLabel : closedLabel}</span>
    </button>
  );
}

export interface SchematicDisclosurePanelProps {
  id: string;
  isOpen: boolean;
  ariaLabel: string;
  accent: Accent;
  children: ReactNode;
}

export function SchematicDisclosurePanel({
  id,
  isOpen,
  ariaLabel,
  accent,
  children,
}: SchematicDisclosurePanelProps) {
  return (
    <section
      id={id}
      aria-label={ariaLabel}
      aria-hidden={!isOpen}
      inert={!isOpen ? true : undefined}
      className={`grid transition-[grid-template-rows,opacity,margin] duration-250 ease-out motion-reduce:transition-none ${
        isOpen
          ? "grid-rows-[1fr] opacity-100 mt-3"
          : "grid-rows-[0fr] opacity-0 mt-0 pointer-events-none"
      }`}
    >
      <div className="overflow-hidden">
        <div
          className={`pt-3 border-t ${ACCENT_BORDER_SOFT[accent]} rounded-lg bg-surface-inset/50 p-3.5 text-fg`}
        >
          {children}
        </div>
      </div>
    </section>
  );
}
