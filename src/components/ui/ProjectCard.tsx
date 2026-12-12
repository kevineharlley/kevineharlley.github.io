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

export function ProjectCard({
  blueprintId,
  domainLabel,
  code,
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
}: Project) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();

  return (
    <article
      data-open={isOpen ? "true" : undefined}
      className={`chip-card ${ACCENT_CHIP_BORDER[accent]} ${ACCENT_GLOW[accent]} rounded-xl p-5 sm:p-7 flex flex-col gap-5 transition-all duration-300`}
    >
      {/* RFC Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border-subtle pb-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className={`font-semibold tracking-widest uppercase ${ACCENT_TEXT[accent]}`}>
            {code}
          </span>
          <span aria-hidden="true" className="text-fg-muted">
            {"//"}
          </span>
          <span className="text-fg-strong uppercase tracking-wider">{domainLabel}</span>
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

      <h3 className={`text-xl sm:text-2xl font-light leading-snug ${ACCENT_TEXT[accent]}`}>
        {title}
      </h3>

      {/* Problem & Constraints + Theme-Reactive System Blueprint */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="rounded-lg border border-border-subtle bg-surface-inset/35 p-4 space-y-1.5">
            <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-fg-muted">
              Problem &amp; Constraints
            </div>
            <p className="text-sm text-fg leading-relaxed">{problemConstraints}</p>
          </div>

          <div
            className={`rounded-lg border ${ACCENT_BORDER_SOFT[accent]} ${ACCENT_BG_SOFT[accent]} p-4 space-y-1.5`}
          >
            <div
              className={`text-[11px] font-mono uppercase tracking-[0.16em] ${ACCENT_TEXT[accent]}`}
            >
              Outcome
            </div>
            <p className="text-sm text-fg-strong leading-relaxed">{outcome}</p>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col gap-3">
          <ProjectBlueprintSvg blueprintId={blueprintId} title={title} accent={accent} />

          <div className="flex flex-wrap gap-1.5" aria-label={`${title} technology stack`}>
            {stack.map((item) => (
              <span
                key={item}
                className="text-xs font-mono px-2.5 py-0.5 rounded-md border border-border-subtle bg-surface-inset/45 text-fg"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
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
              <li key={idx} className="text-fg text-sm leading-relaxed flex gap-2">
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
  );
}
