"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BiChevronLeft, BiChevronRight } from "react-icons/bi";
import { SkillChip } from "@/components/ui/SkillChip";
import {
  skillsSectionLabels,
  techGroupMeta,
  techGroupOrder,
  technologies,
  type TechGroup,
} from "@/data";
import { ACCENT_BG, ACCENT_BORDER, ACCENT_HOVER_BG, ACCENT_TEXT, type Accent } from "@/lib/accent";

export function SkillsGrid() {
  // Empty array = "All" groups shown; otherwise multi-select filter of active groups.
  const [activeGroups, setActiveGroups] = useState<TechGroup[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Tracks horizontal scroll position to disable the prev/next buttons at each end.
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const visibleTechs = useMemo(() => {
    const filtered =
      activeGroups.length === 0
        ? technologies
        : technologies.filter((tech) => activeGroups.includes(tech.group));
    return [...filtered].sort((a, b) => b.level - a.level);
  }, [activeGroups]);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScrollState();
    const resizeObserver = new ResizeObserver(() => {
      updateScrollState();
    });
    resizeObserver.observe(el);
    return () => resizeObserver.disconnect();
  }, [updateScrollState]);

  function resetFilter() {
    setActiveGroups([]);
    scrollRef.current?.scrollTo({ left: 0 });
    requestAnimationFrame(updateScrollState);
  }

  function toggleGroup(group: TechGroup) {
    setActiveGroups((prev) =>
      prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group]
    );
    scrollRef.current?.scrollTo({ left: 0 });
    requestAnimationFrame(updateScrollState);
  }

  function scrollPage(direction: 1 | -1) {
    const el = scrollRef.current;
    if (!el) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({
      left: direction * el.clientWidth,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }

  return (
    <div>
      {/* "All" pill + one toggle pill per technology group. */}
      <fieldset className="flex flex-wrap gap-2 mb-6 border-0 p-0 m-0">
        <legend className="sr-only">Filter skills by category</legend>
        <FilterPill
          label={skillsSectionLabels.allFilter}
          accent="quaternary"
          active={activeGroups.length === 0}
          onClick={resetFilter}
        />
        {techGroupOrder.map((group) => {
          const meta = techGroupMeta[group];
          return (
            <FilterPill
              key={group}
              label={meta.label}
              accent="quaternary"
              active={activeGroups.includes(group)}
              onClick={() => toggleGroup(group)}
            />
          );
        })}
      </fieldset>

      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        className="scroll-h overflow-x-auto pb-2"
      >
        <div className="grid grid-flow-col grid-rows-4 auto-cols-68 gap-4">
          {visibleTechs.map((tech) => (
            <SkillChip key={tech.id} {...tech} />
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-3">
        <button
          type="button"
          onClick={() => scrollPage(-1)}
          disabled={atStart}
          aria-label="Scroll to previous skills"
          className="w-10 h-10 rounded-full border border-border-subtle text-fg disabled:opacity-35 disabled:cursor-not-allowed hover:border-primary hover:text-primary-fg transition-colors flex items-center justify-center cursor-pointer"
        >
          <BiChevronLeft aria-hidden="true" className="text-xl" />
        </button>
        <button
          type="button"
          onClick={() => scrollPage(1)}
          disabled={atEnd}
          aria-label="Scroll to more skills"
          className="w-10 h-10 rounded-full border border-border-subtle text-fg disabled:opacity-35 disabled:cursor-not-allowed hover:border-primary hover:text-primary-fg transition-colors flex items-center justify-center cursor-pointer"
        >
          <BiChevronRight aria-hidden="true" className="text-xl" />
        </button>
      </div>
    </div>
  );
}

function FilterPill({
  label,
  active,
  accent = "quaternary",
  activeAccent = "quinary",
  onClick,
}: {
  label: string;
  active: boolean;
  accent?: Accent;
  activeAccent?: Accent;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-9 px-3.5 py-1.5 rounded-full text-xs tracking-widest border font-mono transition-all duration-200 cursor-pointer ${
        active
          ? `${ACCENT_BG[activeAccent]} text-black font-semibold border-transparent shadow-xs`
          : `bg-transparent ${ACCENT_TEXT[accent]} ${ACCENT_BORDER[accent]} ${ACCENT_HOVER_BG[activeAccent]} hover:text-black hover:border-transparent`
      }`}
    >
      {label}
    </button>
  );
}
