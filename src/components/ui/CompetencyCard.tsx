"use client";

import { useId, useState } from "react";
import {
  SchematicDisclosurePanel,
  SchematicDisclosureTrigger,
} from "@/components/ui/SchematicDisclosure";
import type { CompetencyPillar } from "@/data/types";
import {
  ACCENT_BG_SOFT,
  ACCENT_BORDER_SOFT,
  ACCENT_CHIP_BORDER,
  ACCENT_GLOW,
  ACCENT_TEXT,
} from "@/lib/accent";
import { navigateToBrainRegion } from "@/lib/brainDiveStore";

export function CompetencyCard({
  code,
  title,
  accent,
  summary,
  capabilities,
  architecturalEvidence,
  proofLinks,
}: CompetencyPillar) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();

  return (
    <article
      data-open={isOpen ? "true" : undefined}
      className={`chip-card ${ACCENT_CHIP_BORDER[accent]} ${ACCENT_GLOW[accent]} rounded-xl p-5 sm:p-6 flex flex-col gap-3.5 relative h-full transition-all duration-300`}
    >
      <div className="flex flex-col gap-1">
        <span
          className={`text-[11px] font-mono tracking-[0.18em] uppercase ${ACCENT_TEXT[accent]}`}
        >
          {code}
        </span>
        <h3 className="text-base sm:text-lg font-semibold text-fg-strong leading-snug">
          {title}
        </h3>
      </div>

      <p className="text-sm text-fg leading-relaxed">{summary}</p>

      <div className="flex flex-wrap gap-1.5" aria-label={`${title} capabilities`}>
        {capabilities.map((cap) => (
          <span
            key={cap}
            className="text-xs px-2.5 py-1 rounded-md border border-border-subtle bg-surface-inset/45 text-fg-strong leading-tight"
          >
            {cap}
          </span>
        ))}
      </div>

      {proofLinks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] font-mono uppercase tracking-wider text-fg-muted">
            Proof:
          </span>
          {proofLinks.map((link) => (
            <button
              key={`${link.targetRegionId}-${link.label}`}
              type="button"
              onClick={() => navigateToBrainRegion(link.targetRegionId, "section")}
              className={`inline-flex items-center gap-1 min-h-8 px-2.5 py-1 rounded-full text-xs font-mono border transition-colors cursor-pointer ${ACCENT_BORDER_SOFT[accent]} ${ACCENT_BG_SOFT[accent]} ${ACCENT_TEXT[accent]} hover:opacity-85`}
            >
              <span>{link.label}</span>
              <span aria-hidden="true">↗</span>
            </button>
          ))}
        </div>
      )}

      {architecturalEvidence.length > 0 && (
        <div className="mt-auto pt-2">
          <SchematicDisclosureTrigger
            isOpen={isOpen}
            panelId={panelId}
            onToggle={() => setIsOpen((prev) => !prev)}
            accent={accent}
            closedLabel={`Architectural Evidence (${architecturalEvidence.length}) ↓`}
            openLabel="Hide Evidence ↑"
          />
          <SchematicDisclosurePanel
            id={panelId}
            isOpen={isOpen}
            ariaLabel={`${title} architectural evidence`}
            accent={accent}
          >
            <ul className="space-y-2">
              {architecturalEvidence.map((item, idx) => (
                <li key={idx} className="text-fg text-sm leading-relaxed flex gap-2">
                  <span aria-hidden="true" className={`${ACCENT_TEXT[accent]} shrink-0`}>
                    ▸
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </SchematicDisclosurePanel>
        </div>
      )}
    </article>
  );
}
