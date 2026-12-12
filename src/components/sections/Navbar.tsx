"use client";

import { useEffect, useRef, useState } from "react";
import { AccentDots } from "@/components/ui/AccentDots";
import { NeuralLocatorHud } from "@/components/ui/NeuralLocatorHud";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BRAIN_REGION_BY_ID, BRAIN_REGIONS } from "@/data/profile";
import type { SectionMeta } from "@/data/types";
import {
  ACCENT_BG,
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_BORDER_SOFT,
  ACCENT_GLOW_TEXT,
  ACCENT_TEXT,
} from "@/lib/accent";
import {
  getTransientDiveState,
  navigateToBrainRegion,
  navigateToDorsalCortex,
  setPreviewBrainRegion,
  subscribeTransientDive,
  useBrainDiveUi,
} from "@/lib/brainDiveStore";

type NavbarProps = {
  sections: readonly SectionMeta[];
};

export function Navbar({ sections }: NavbarProps) {
  const { stageMode, activeRegionId } = useBrainDiveUi();
  const [sheetOpen, setSheetOpen] = useState(false);

  const depthRef = useRef<HTMLSpanElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const sheetTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const syncTelemetry = (pageProgress: number) => {
      const pct = Math.max(0, Math.min(100, Math.round(pageProgress * 100)));
      if (depthRef.current) {
        depthRef.current.textContent = `${pct}%`;
      }
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, pageProgress)).toFixed(4)})`;
      }
    };

    syncTelemetry(getTransientDiveState().pageProgress);
    return subscribeTransientDive((dive) => {
      syncTelemetry(dive.pageProgress);
    });
  }, []);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSheetOpen(false);
        sheetTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sheetOpen]);

  const activeRegion = activeRegionId ? BRAIN_REGION_BY_ID[activeRegionId] : null;
  const activeSectionLabel =
    stageMode === "hero" || !activeRegion ? "Overview" : activeRegion.displayTitle;
  const isHero = stageMode === "hero" || !activeRegion;
  const activeAccent = isHero ? "primary" : activeRegion.accent;

  return (
    <>
      <nav
        data-ui-surface
        aria-label="Main Navigation"
        className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between gap-2 py-2 px-3 sm:px-6 bg-surface/88 backdrop-blur-lg border-b border-border-subtle"
      >
        {/* Left: Home Return & 3-Accent Signature */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSheetOpen(false);
              navigateToDorsalCortex();
            }}
            aria-label="Return to Home"
            className="inline-flex items-center gap-2 px-2.5 py-1.5 min-h-9 rounded border border-border-subtle bg-surface-inset/60 font-mono text-[0.68rem] tracking-[0.14em] uppercase text-fg-strong hover:border-primary hover:text-primary-fg transition-colors duration-150 cursor-pointer"
          >
            <span>KEH · Home</span>
          </button>
          <div className="hidden sm:flex items-center gap-1.5">
            <AccentDots dotClassName="opacity-80" />
          </div>
        </div>

        {/* Center (Desktop xl+): 6 Section Links */}
        <ul className="hidden xl:flex items-center justify-center gap-1 flex-1 min-w-0 px-2">
          {sections.map((section) => {
            const isActive = activeRegion?.sectionId === section.id;
            const activeClass = isActive
              ? `${ACCENT_TEXT[section.accent]} ${ACCENT_GLOW_TEXT[section.accent]} ${ACCENT_BG_SOFT[section.accent]} font-semibold`
              : "text-fg-muted hover:text-fg-strong hover:bg-surface-inset/50";
            return (
              <li key={section.id} className="shrink-0">
                <a
                  href={`#${section.id}`}
                  aria-current={isActive ? "location" : undefined}
                  onMouseEnter={() => setPreviewBrainRegion(section.regionId)}
                  onMouseLeave={() => setPreviewBrainRegion(null)}
                  onFocus={() => setPreviewBrainRegion(section.regionId)}
                  onBlur={() => setPreviewBrainRegion(null)}
                  onClick={(e) => {
                    e.preventDefault();
                    setPreviewBrainRegion(null);
                    navigateToBrainRegion(section.regionId, "section");
                  }}
                  className={`min-h-9 px-2.5 rounded font-mono text-xs tracking-[0.12em] uppercase flex items-center whitespace-nowrap transition-colors duration-150 ${activeClass}`}
                >
                  {section.navLabel}
                </a>
              </li>
            );
          })}
        </ul>

        {/* Right: Active Section Pill (<xl), Depth %, Mobile Menu Trigger, Signal Clock, ThemeToggle */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`hidden sm:inline-flex xl:hidden items-center gap-1.5 px-2.5 py-1 rounded border font-mono text-[0.65rem] tracking-[0.12em] uppercase ${
              isHero
                ? "border-border-subtle bg-surface-inset/60 text-fg-strong"
                : `${ACCENT_BORDER_SOFT[activeAccent]} ${ACCENT_BG_SOFT[activeAccent]} ${ACCENT_TEXT[activeAccent]}`
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full ${ACCENT_BG[activeAccent]}`}
            />
            <span>{activeSectionLabel}</span>
          </span>

          <span
            ref={depthRef}
            aria-label="Scroll progress"
            className="font-mono text-xs tabular-telemetry text-fg-muted min-w-[3.2ch] text-right"
          >
            0%
          </span>

          <button
            ref={sheetTriggerRef}
            type="button"
            onClick={() => setSheetOpen((prev) => !prev)}
            aria-expanded={sheetOpen}
            aria-controls="mobile-stratum-sheet"
            aria-label={sheetOpen ? "Close section navigator" : "Open section navigator"}
            className="xl:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-9 rounded border border-border-subtle bg-surface-inset/70 font-mono text-[0.66rem] tracking-[0.12em] uppercase text-fg-strong hover:border-primary transition-colors duration-150 cursor-pointer"
          >
            <span>{sheetOpen ? "Close" : "Sections"}</span>
          </button>

          <NeuralLocatorHud />
          <ThemeToggle />
        </div>

        {/* Bottom 2px Progress Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] bg-border-subtle/40 overflow-hidden"
        >
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left bg-linear-to-r from-primary via-secondary to-tertiary"
            style={{ transform: "scaleX(0)" }}
          />
        </div>
      </nav>

      {/* Accessible Mobile / Compact Section Sheet (always mounted for valid aria-controls) */}
      <dialog
        id="mobile-stratum-sheet"
        open={sheetOpen}
        aria-label="Section Navigation"
        hidden={!sheetOpen}
        className="xl:hidden m-0 p-0 border-0 bg-transparent"
      >
        <button
          type="button"
          aria-label="Dismiss section navigator"
          onClick={() => setSheetOpen(false)}
          className="fixed inset-0 z-40 bg-void/70 backdrop-blur-sm cursor-default"
        />
        <div
          data-ui-surface
          className="fixed top-16 inset-x-3 sm:inset-x-6 z-50 max-w-xl mx-auto neural-section-shell rounded-2xl p-4 sm:p-5 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-border-subtle">
            <span className="font-mono text-xs tracking-[0.14em] uppercase text-fg-strong">
              Jump to Section
            </span>
            <button
              type="button"
              onClick={() => {
                setSheetOpen(false);
                sheetTriggerRef.current?.focus();
              }}
              className="px-2.5 py-1 rounded border border-border-subtle font-mono text-[0.65rem] tracking-[0.12em] uppercase text-fg-muted hover:text-fg-strong cursor-pointer"
            >
              Close
            </button>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[68svh] overflow-y-auto">
            {BRAIN_REGIONS.map((region) => {
              const isActive = activeRegionId === region.id;
              return (
                <li key={region.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSheetOpen(false);
                      navigateToBrainRegion(region.id, "section");
                    }}
                    className={`w-full text-left rounded-xl p-3 border transition-colors duration-150 cursor-pointer ${
                      isActive
                        ? `${ACCENT_BORDER[region.accent]} ${ACCENT_BG_SOFT[region.accent]}`
                        : "border-border-subtle bg-surface-inset/50 hover:bg-surface-inset"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`w-2 h-2 rounded-full shrink-0 ${ACCENT_BG[region.accent]}`}
                      />
                      <span
                        className={`text-sm font-semibold ${
                          isActive ? ACCENT_TEXT[region.accent] : "text-fg-strong"
                        }`}
                      >
                        {region.displayTitle}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-fg-muted truncate">
                      {region.hardwareArchetype}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </dialog>
    </>
  );
}
