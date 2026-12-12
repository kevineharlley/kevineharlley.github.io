"use client";

import { useMemo, useState } from "react";
import { isSubModuleActive } from "@/components/ui/HardwareCalloutOverlay";
import { SkillChip, SkillPill } from "@/components/ui/SkillChip";
import { skillsSectionLabels } from "@/data/profile";
import { techGroupMeta, techGroupOrder, technologies } from "@/data/technologies";
import type { Accent, TechGroup } from "@/data/types";
import {
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_GLOW_TEXT,
  ACCENT_TEXT,
} from "@/lib/accent";
import { setHoveredSubModule, useBrainDiveUi } from "@/lib/brainDiveStore";

export function SkillsGrid() {
  // Empty array = all 5 domains visible upfront; multi-select filter optional.
  const [activeGroups, setActiveGroups] = useState<TechGroup[]>([]);
  const { activeSubModule, hoveredSubModule } = useBrainDiveUi();

  const visibleGroups = useMemo(() => {
    const groups =
      activeGroups.length === 0
        ? techGroupOrder
        : techGroupOrder.filter((group) => activeGroups.includes(group));

    return groups.map((group) => {
      const items = technologies.filter((tech) => tech.group === group);
      return {
        group,
        domainIdx: techGroupOrder.indexOf(group),
        meta: techGroupMeta[group],
        primaryItems: items.filter((tech) => tech.tier === "primary"),
        secondaryItems: items.filter((tech) => tech.tier === "secondary"),
        totalCount: items.length,
      };
    });
  }, [activeGroups]);

  function resetFilter() {
    setActiveGroups([]);
  }

  function toggleGroup(group: TechGroup) {
    setActiveGroups((prev) => {
      const next = prev.includes(group)
        ? prev.filter((g) => g !== group)
        : [...prev, group];
      return next.length === techGroupOrder.length ? [] : next;
    });
  }

  return (
    <div className="space-y-6">
      {/* 5-Domain Filter Bar */}
      <fieldset
        data-ui-surface
        className="pointer-events-auto inline-flex flex-wrap gap-2 border-0 p-2 -m-2 rounded-2xl neural-readability-scrim"
      >
        <legend className="sr-only">Filter technical stack by domain</legend>
        <FilterPill
          label={skillsSectionLabels.allFilter}
          count={technologies.length}
          accent="primary"
          active={activeGroups.length === 0}
          onClick={resetFilter}
        />
        {techGroupOrder.map((group) => {
          const meta = techGroupMeta[group];
          const count = technologies.filter((tech) => tech.group === group).length;
          return (
            <FilterPill
              key={group}
              label={meta.label}
              count={count}
              accent={meta.accent}
              active={activeGroups.includes(group)}
              onClick={() => toggleGroup(group)}
            />
          );
        })}
      </fieldset>

      {/* Editorial Top-Hairline 5-Domain Matrix (Two-Tier: Primary Chips + Secondary Pills) */}
      <div className="space-y-7">
        {visibleGroups.map(
          ({ group, domainIdx, meta, primaryItems, secondaryItems, totalCount }) => {
            const active = isSubModuleActive("temporal", domainIdx, activeSubModule, hoveredSubModule);
            return (
              <div
                key={group}
                onMouseEnter={() =>
                  setHoveredSubModule({ regionId: "temporal", index: domainIdx, source: "2d" })
                }
                onMouseLeave={() => setHoveredSubModule(null)}
              >
                <section
                  aria-labelledby={`tech-domain-${group}`}
                  data-sub-module={`temporal:${domainIdx}`}
                  data-sub-accent={meta.accent}
                  data-sub-active={active ? "true" : undefined}
                  className="border-t border-border-subtle rounded-xl pt-5 px-3.5 pb-2 -mx-3.5 space-y-4"
                >
                <div
                  data-ui-surface
                  className="pointer-events-auto inline-flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 w-full rounded-xl px-3 py-2 -mx-3 neural-readability-scrim"
                >
                  <div>
                    <h3
                      id={`tech-domain-${group}`}
                      className={`text-xs sm:text-sm font-mono font-semibold tracking-[0.18em] uppercase ${ACCENT_TEXT[meta.accent]}`}
                    >
                      {meta.label}
                    </h3>
                    <p className="text-xs sm:text-sm text-fg-muted mt-0.5">{meta.subtitle}</p>
                  </div>
                  <span className="text-xs font-mono tabular-telemetry text-fg-muted shrink-0">
                    {totalCount} TOOLS
                  </span>
                </div>

                {primaryItems.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {primaryItems.map((tech) => (
                      <SkillChip
                        key={tech.id}
                        icon={tech.icon}
                        name={tech.name}
                        accent={tech.accent}
                        brandTone={tech.brandTone}
                      />
                    ))}
                  </div>
                )}

                {secondaryItems.length > 0 && (
                  <div
                    className="flex flex-wrap items-center gap-2 pt-0.5"
                    aria-label={`${meta.label} supporting capabilities`}
                  >
                    {secondaryItems.map((tech) => (
                      <SkillPill
                        key={tech.id}
                        icon={tech.icon}
                        name={tech.name}
                        accent={tech.accent}
                        brandTone={tech.brandTone}
                      />
                    ))}
                  </div>
                )}
                </section>
              </div>
            );
          }
        )}
      </div>
    </div>
  );
}

function FilterPill({
  label,
  count,
  active,
  accent,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  accent: Accent;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-2 min-h-9 px-3.5 py-1.5 rounded-full text-xs tracking-wider border font-mono transition-all duration-200 cursor-pointer ${
        active
          ? `${ACCENT_BG_SOFT[accent]} ${ACCENT_BORDER[accent]} ${ACCENT_TEXT[accent]} ${ACCENT_GLOW_TEXT[accent]} font-semibold`
          : "bg-surface/75 backdrop-blur-md border-border-subtle text-fg-muted hover:text-fg-strong hover:border-fg-muted/60"
      }`}
    >
      <span>{label}</span>
      <span className="tabular-telemetry opacity-80">{count}</span>
    </button>
  );
}
