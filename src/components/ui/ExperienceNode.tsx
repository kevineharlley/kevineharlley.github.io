"use client";

import { type ReactNode, useId, useState } from "react";
import {
  SchematicDisclosurePanel,
  SchematicDisclosureTrigger,
} from "@/components/ui/SchematicDisclosure";
import {
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_CHIP_BORDER,
  ACCENT_GLOW,
  ACCENT_PULSE_VAR,
  ACCENT_TEXT,
  type Accent,
} from "@/lib/accent";

export function ExperienceNode({
  iconNode,
  title,
  subtitle,
  description,
  details,
  accent = "primary",
}: {
  iconNode?: ReactNode;
  title: string;
  subtitle?: string;
  description: string;
  details?: string[];
  accent?: Accent;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const hasDetails = Boolean(details && details.length > 0);

  return (
    <div className="flex gap-4 items-stretch">
      <div className="flex flex-col items-center pt-5">
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 pulse-node ${ACCENT_PULSE_VAR[accent]} border ${ACCENT_BORDER[accent]} ${ACCENT_BG_SOFT[accent]}`}
        >
          {iconNode}
        </div>
        <div className={`flex-1 w-px mt-2 min-h-6 ${ACCENT_BG_SOFT[accent]}`} />
      </div>

      <article
        data-ui-surface
        data-open={isOpen ? "true" : undefined}
        className={`pointer-events-auto chip-card ${ACCENT_CHIP_BORDER[accent]} ${ACCENT_GLOW[accent]} rounded-xl p-6 sm:p-7 flex-1 min-w-0 flex flex-col gap-3 transition-all duration-300`}
      >
        <div>
          <h3 className="font-semibold text-fg-strong text-base leading-snug">{title}</h3>
          {subtitle && (
            <span className="text-xs font-mono tabular-telemetry text-fg-muted mt-1 block">
              {subtitle}
            </span>
          )}
        </div>

        <p className="text-fg text-sm sm:text-[15px] leading-relaxed">{description}</p>

        {hasDetails && details && (
          <div className="mt-auto pt-1">
            <SchematicDisclosureTrigger
              isOpen={isOpen}
              panelId={panelId}
              onToggle={() => setIsOpen((prev) => !prev)}
              accent={accent}
              closedLabel={`Leadership Details (${details.length}) ↓`}
              openLabel="Hide Details ↑"
            />
            <SchematicDisclosurePanel
              id={panelId}
              isOpen={isOpen}
              ariaLabel={`${title} details`}
              accent={accent}
            >
              <ul className="space-y-1.5">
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
          </div>
        )}
      </article>
    </div>
  );
}
