"use client";

import Image from "next/image";
import { type ReactNode, useId, useState } from "react";
import {
  SchematicDisclosurePanel,
  SchematicDisclosureTrigger,
} from "@/components/ui/SchematicDisclosure";
import type { WorkExperience } from "@/data/types";
import {
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_BORDER_SOFT,
  ACCENT_CHIP_BORDER,
  ACCENT_GLOW,
  ACCENT_TEXT,
} from "@/lib/accent";

export function ExperienceCard({
  company,
  role,
  dateRange,
  tier,
  kpis,
  summary,
  details,
  logo,
  iconNode,
  accent,
}: Omit<WorkExperience, "icon"> & { iconNode?: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const isPrimary = tier === "primary";

  return (
    <article
      data-open={isOpen ? "true" : undefined}
      className={`chip-card ${ACCENT_CHIP_BORDER[accent]} ${ACCENT_GLOW[accent]} rounded-xl flex flex-col gap-3.5 text-left transition-all duration-300 w-full relative ${
        isPrimary ? "p-5 sm:p-6 shadow-md" : "p-4 sm:p-5"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          <div
            className={`${
              isPrimary ? "w-13 h-13" : "w-11 h-11"
            } rounded-full flex items-center justify-center shrink-0 border ${ACCENT_BORDER[accent]} ${ACCENT_BG_SOFT[accent]}`}
          >
            {logo ? (
              <Image
                src={logo}
                alt={`${company} logo`}
                width={34}
                height={34}
                className="max-w-8 max-h-8 object-contain"
                unoptimized
              />
            ) : (
              iconNode
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3
                className={`font-semibold text-fg-strong ${
                  isPrimary ? "text-base sm:text-lg" : "text-base"
                }`}
              >
                {company}
              </h3>
              <span
                className={`text-[10px] font-mono tracking-widest uppercase px-2 py-0.5 rounded-sm border ${
                  isPrimary
                    ? `${ACCENT_BORDER_SOFT[accent]} ${ACCENT_BG_SOFT[accent]} ${ACCENT_TEXT[accent]}`
                    : "border-border-subtle bg-surface-inset/50 text-fg-muted"
                }`}
              >
                {isPrimary ? "PRIMARY IMPACT" : "FOUNDATION"}
              </span>
            </div>
            <span
              className={`${
                isPrimary ? "text-sm sm:text-base" : "text-sm"
              } font-medium mt-0.5 block ${ACCENT_TEXT[accent]}`}
            >
              {role}
            </span>
          </div>
        </div>

        {dateRange && (
          <span className="text-xs font-mono tabular-telemetry text-fg-muted shrink-0 sm:pt-0.5">
            {dateRange}
          </span>
        )}
      </div>

      {kpis && kpis.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label={`${company} highlights`}>
          {kpis.map((tag) => (
            <span
              key={tag}
              className={`text-[11px] font-mono tabular-telemetry px-2.5 py-0.5 rounded-full border ${ACCENT_BORDER_SOFT[accent]} ${ACCENT_BG_SOFT[accent]} ${ACCENT_TEXT[accent]}`}
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      <p className="text-fg text-sm leading-relaxed">{summary}</p>

      {details.length > 0 && (
        <div className="pt-1 flex items-center justify-between gap-3">
          <SchematicDisclosureTrigger
            isOpen={isOpen}
            panelId={panelId}
            onToggle={() => setIsOpen((prev) => !prev)}
            accent={accent}
            closedLabel={`Execution Details (${details.length}) ↓`}
            openLabel="Collapse Details ↑"
          />
        </div>
      )}

      {details.length > 0 && (
        <SchematicDisclosurePanel
          id={panelId}
          isOpen={isOpen}
          ariaLabel={`${company} — ${role} execution details`}
          accent={accent}
        >
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5">
            {details.map((item, idx) => (
              <li key={idx} className="text-fg text-sm leading-relaxed flex gap-2">
                <span aria-hidden="true" className={`${ACCENT_TEXT[accent]} shrink-0`}>
                  ▸
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </SchematicDisclosurePanel>
      )}
    </article>
  );
}
