"use client";

import { useId, useState } from "react";
import { ProjectBlueprintSvg } from "@/components/ui/ProjectBlueprintSvg";
import {
  SchematicDisclosurePanel,
  SchematicDisclosureTrigger,
} from "@/components/ui/SchematicDisclosure";
import type { Project } from "@/data/types";
import {
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_BORDER_SOFT,
  ACCENT_CHIP_BORDER,
  ACCENT_GLOW,
  ACCENT_HOVER_BG,
  ACCENT_TEXT,
} from "@/lib/accent";

export interface ProjectCardProps extends Project {
  subModuleId?: string;
  isSubActive?: boolean;
  onSubMouseEnter?: () => void;
  onSubMouseLeave?: () => void;
}

export function ProjectCard({
  blueprintId,
  domainLabel,
  title,
  contextTag,
  headlineMetric,
  problemConstraints,
  decisions,
  outcome,
  stack,
  linkHref,
  linkText,
  accent,
  subModuleId,
  isSubActive = false,
  onSubMouseEnter,
  onSubMouseLeave,
}: ProjectCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();

  return (
    <div onMouseEnter={onSubMouseEnter} onMouseLeave={onSubMouseLeave}>
      <article
        data-ui-surface
        data-sub-module={subModuleId}
        data-sub-active={isSubActive ? "true" : undefined}
        data-open={isOpen ? "true" : undefined}
        className={`pointer-events-auto chip-card ${ACCENT_CHIP_BORDER[accent]} ${ACCENT_GLOW[accent]} rounded-xl p-6 sm:p-8 flex flex-col gap-5 transition-all duration-300`}
      >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border-subtle pb-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className={`font-semibold uppercase tracking-wider ${ACCENT_TEXT[accent]}`}>
            {domainLabel}
          </span>
          <span aria-hidden="true" className="text-fg-muted">
            ·
          </span>
          <span className="text-fg-muted">{contextTag}</span>
        </div>

        <span
          className={`self-start sm:self-auto text-xs font-mono font-semibold tabular-telemetry px-3 py-1 rounded-full border ${ACCENT_BORDER_SOFT[accent]} ${ACCENT_BG_SOFT[accent]} ${ACCENT_TEXT[accent]}`}
        >
          {headlineMetric}
        </span>
      </div>

      <h3 className="text-xl sm:text-2xl font-semibold tracking-tight leading-snug text-fg-strong">
        {title}
      </h3>

      {/* Vertical Editorial Stack: 2-Up Problem & Outcome -> Full-Width System Blueprint */}
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg bg-surface-inset/40 p-4 sm:p-5 space-y-1.5">
            <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-fg-muted">
              Problem &amp; Constraints
            </div>
            <p className="text-sm sm:text-[15px] text-fg leading-relaxed">{problemConstraints}</p>
          </div>

          <div className={`rounded-lg ${ACCENT_BG_SOFT[accent]} p-4 sm:p-5 space-y-1.5`}>
            <div
              className={`text-[11px] font-mono uppercase tracking-[0.16em] ${ACCENT_TEXT[accent]}`}
            >
              Outcome
            </div>
            <p className="text-sm sm:text-[15px] text-fg-strong leading-relaxed">{outcome}</p>
          </div>
        </div>

        <ProjectBlueprintSvg blueprintId={blueprintId} title={title} accent={accent} />

        <p
          aria-label={`${title} technology stack`}
          className="font-mono text-xs text-fg-muted leading-relaxed"
        >
          {stack.join(" · ")}
        </p>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {decisions.length > 0 ? (
          <SchematicDisclosureTrigger
            isOpen={isOpen}
            panelId={panelId}
            onToggle={() => setIsOpen((prev) => !prev)}
            accent={accent}
            closedLabel={`Engineering & HCI Decisions (${decisions.length}) ↓`}
            openLabel="Hide Engineering Decisions ↑"
          />
        ) : (
          <span />
        )}

        {linkHref && (
          <a
            href={linkHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 min-h-9 px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold border ${ACCENT_TEXT[accent]} ${ACCENT_BORDER[accent]} ${ACCENT_HOVER_BG[accent]} hover:text-surface transition-colors duration-200`}
          >
            <span>{linkText ?? "View System"}</span>
            <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>

      {decisions.length > 0 && (
        <SchematicDisclosurePanel
          id={panelId}
          isOpen={isOpen}
          ariaLabel={`${title} engineering and HCI decisions`}
          accent={accent}
        >
          <ul className="space-y-2">
            {decisions.map((decision, idx) => (
              <li key={idx} className="text-fg text-sm sm:text-[15px] leading-relaxed flex gap-2">
                <span aria-hidden="true" className={`${ACCENT_TEXT[accent]} shrink-0`}>
                  ▸
                </span>
                <span>{decision}</span>
              </li>
            ))}
          </ul>
        </SchematicDisclosurePanel>
      )}
      </article>
    </div>
  );
}
