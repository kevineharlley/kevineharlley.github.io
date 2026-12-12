"use client";

import { useMemo, useState } from "react";
import { SkillChip } from "@/components/ui/SkillChip";
import { skillsSectionLabels } from "@/data/profile";
import { techGroupMeta, techGroupOrder, technologies } from "@/data/technologies";
import type { Accent, TechGroup } from "@/data/types";
import {
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_GLOW_TEXT,
  ACCENT_TEXT,
} from "@/lib/accent";

export function SkillsGrid() {
  // Empty array = "ALL" macro-domains shown; otherwise multi-select filter of active domains.
  const [activeGroups, setActiveGroups] = useState<TechGroup[]>([]);

  const visibleGroups = useMemo(() => {
    const groups =
      activeGroups.length === 0
        ? techGroupOrder
        : techGroupOrder.filter((group) => activeGroups.includes(group));

    return groups.map((group) => ({
      group,
      meta: techGroupMeta[group],
      items: technologies.filter((tech) => tech.group === group),
    }));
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
      {/* 4-Domain Filter Bar */}
      <fieldset className="flex flex-wrap gap-2 border-0 p-0 m-0">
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

      {/* Vertical Domain Matrix */}
      <div className="space-y-6">
        {visibleGroups.map(({ group, meta, items }) => (
          <section
            key={group}
            aria-labelledby={`tech-domain-${group}`}
            className="rounded-xl border border-border-subtle bg-surface-inset/25 p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 border-b border-border-subtle pb-3">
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
                {items.length} TOOLS
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {items.map((tech) => (
                <SkillChip
                  key={tech.id}
                  icon={tech.icon}
                  name={tech.name}
                  applicationBadge={tech.applicationBadge}
                  accent={tech.accent}
                  brandTone={tech.brandTone}
                />
              ))}
            </div>
          </section>
        ))}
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
          : "bg-transparent border-border-subtle text-fg-muted hover:text-fg-strong hover:border-fg-muted/60"
      }`}
    >
      <span>{label}</span>
      <span className="tabular-telemetry opacity-80">{count}</span>
    </button>
  );
}
