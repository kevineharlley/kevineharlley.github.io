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
  ACCENT_CHIP_BORDER,
  ACCENT_GLOW,
  ACCENT_TEXT,
} from "@/lib/accent";

export interface ExperienceCardProps extends Omit<WorkExperience, "icon"> {
  iconNode?: ReactNode;
  subModuleId?: string;
  isSubActive?: boolean;
  onSubMouseEnter?: () => void;
  onSubMouseLeave?: () => void;
}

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
  subModuleId,
  isSubActive = false,
  onSubMouseEnter,
  onSubMouseLeave,
}: ExperienceCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const isPrimary = tier === "primary";

  return (
    <div className="w-full" onMouseEnter={onSubMouseEnter} onMouseLeave={onSubMouseLeave}>
      <article
        data-ui-surface
        data-sub-module={subModuleId}
        data-sub-active={isSubActive ? "true" : undefined}
        data-open={isOpen ? "true" : undefined}
        className={`pointer-events-auto chip-card ${ACCENT_CHIP_BORDER[accent]} ${ACCENT_GLOW[accent]} rounded-xl flex flex-col gap-3.5 text-left transition-all duration-300 w-full relative ${
          isPrimary ? "p-6 sm:p-8 shadow-md" : "p-5 sm:p-6"
        }`}
      >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          <div
            className={`${
              isPrimary ? "w-12 h-12" : "w-11 h-11"
            } rounded-full flex items-center justify-center shrink-0 border ${ACCENT_BORDER[accent]} ${ACCENT_BG_SOFT[accent]}`}
          >
            {logo ? (
              <Image
                src={logo}
                alt={`${company} logo`}
                width={32}
                height={32}
                className="max-w-7 max-h-7 object-contain"
                unoptimized
              />
            ) : (
              iconNode
            )}
          </div>
          <div className="min-w-0">
            <h3
              className={`font-semibold text-fg-strong ${
                isPrimary ? "text-lg sm:text-xl" : "text-base sm:text-lg"
              }`}
            >
              {company}
            </h3>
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
        <p
          aria-label={`${company} highlights`}
          className={`text-xs font-mono tabular-telemetry leading-relaxed ${ACCENT_TEXT[accent]}`}
        >
          {kpis.join(" · ")}
        </p>
      )}

      <p className="text-fg text-sm sm:text-[15px] leading-relaxed">{summary}</p>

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
              <li key={idx} className="text-fg text-sm sm:text-[15px] leading-relaxed flex gap-2">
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
    </div>
  );
}
