"use client";

import { useEffect, useRef, useState } from "react";
import { BRAIN_REGION_BY_ID, BRAIN_REGIONS } from "@/data/profile";
import {
  ACCENT_BG,
  ACCENT_BORDER,
  ACCENT_CHIP_BORDER,
  ACCENT_PULSE_VAR,
  ACCENT_TEXT,
} from "@/lib/accent";
import {
  navigateToBrainRegion,
  subscribeTransientDive,
  useBrainDiveUi,
} from "@/lib/brainDiveStore";

export function NeuralLocatorHud() {
  const { stageMode, activeRegionId, hoveredHardware, pulseBurst } =
    useBrainDiveUi();
  const [collapsed, setCollapsed] = useState(false);
  const [dismissedBurstCount, setDismissedBurstCount] = useState(0);
  const depthTextRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const updateDepth = (pageProgress: number) => {
      if (depthTextRef.current) {
        depthTextRef.current.textContent = `${Math.round(pageProgress * 100)}%`;
      }
    };
    return subscribeTransientDive((dive) => {
      updateDepth(dive.pageProgress);
    });
  }, []);

  useEffect(() => {
    if (!pulseBurst) return;
    const targetCount = pulseBurst.count;
    const id = setTimeout(() => setDismissedBurstCount(targetCount), 1250);
    return () => clearTimeout(id);
  }, [pulseBurst]);

  const currentRegion = activeRegionId
    ? BRAIN_REGION_BY_ID[activeRegionId]
    : BRAIN_REGIONS[0];
  const isVisible = stageMode !== "hero";
  const showBurstBanner =
    pulseBurst !== null && pulseBurst.count !== dismissedBurstCount;

  // Clamp floating hardware callout safely within viewport bounds
  const viewportW = typeof window !== "undefined" ? window.innerWidth : 1280;
  const viewportH = typeof window !== "undefined" ? window.innerHeight : 800;
  const calloutLeft = hoveredHardware
    ? Math.max(12, Math.min(viewportW - 290, hoveredHardware.clientX + 16))
    : 16;
  const calloutTop = hoveredHardware
    ? Math.max(72, Math.min(viewportH - 110, hoveredHardware.clientY - 18))
    : 72;

  const hoveredRegion = hoveredHardware
    ? BRAIN_REGION_BY_ID[hoveredHardware.regionId]
    : null;
  const burstRegion = pulseBurst
    ? BRAIN_REGION_BY_ID[pulseBurst.regionId]
    : null;

  return (
    <>
      {/* Floating 3D Silicon-Neuron Component Micro-Spec Callout */}
      {hoveredHardware && hoveredRegion && (
        <div
          style={{ left: calloutLeft, top: calloutTop }}
          className="pointer-events-none fixed z-40"
        >
          <output
            aria-live="polite"
            className={`block chip-card ${ACCENT_CHIP_BORDER[hoveredRegion.accent]} rounded-lg px-3.5 py-2.5 max-w-[17rem] shadow-xl`}
          >
            <div className="flex items-center gap-2 mb-0.5">
              <span
                className={`font-mono text-[0.6rem] tracking-[0.16em] uppercase px-1.5 py-0.5 rounded border ${ACCENT_BORDER[hoveredRegion.accent]} ${ACCENT_TEXT[hoveredRegion.accent]}`}
              >
                {hoveredHardware.callout.roleBadge}
              </span>
              <span className="font-mono text-[0.6rem] tracking-[0.12em] uppercase text-fg-muted">
                {hoveredRegion.shortLabel}
              </span>
            </div>
            <p className="text-xs font-semibold text-fg-strong leading-snug">
              {hoveredHardware.callout.partName}
            </p>
            <p className={`font-mono text-[0.65rem] mt-0.5 ${ACCENT_TEXT[hoveredRegion.accent]}`}>
              {hoveredHardware.callout.specTag}
            </p>
            <p className="font-mono text-[0.58rem] tracking-[0.14em] uppercase text-fg-muted mt-1">
              CLICK TO PULSE NODE
            </p>
          </output>
        </div>
      )}

      {/* Signal Pulse Fired Micro-Toast */}
      {showBurstBanner && burstRegion && (
        <div
          data-ui-surface
          className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-40"
        >
          <output
            aria-live="polite"
            className={`block chip-card ${ACCENT_CHIP_BORDER[burstRegion.accent]} rounded-full px-4 py-1.5 shadow-lg`}
          >
            <span
              className={`font-mono text-[0.68rem] tracking-[0.16em] uppercase ${ACCENT_TEXT[burstRegion.accent]}`}
            >
              ⚡ SIGNAL PULSE // {burstRegion.shortLabel} NODE
            </span>
          </output>
        </div>
      )}

      {/* Bottom-Right Compact Section Locator & Unlabeled Mini-Map Pill */}
      {isVisible && (
        <aside
          data-ui-surface
          aria-label="Section Locator"
          className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40"
        >
          <div
            className={`chip-card ${ACCENT_CHIP_BORDER[currentRegion.accent]} rounded-xl shadow-2xl transition-all duration-200 ${
              collapsed ? "px-3 py-2" : "p-3 sm:p-3.5 w-[16.5rem] sm:w-[18.5rem]"
            }`}
          >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                aria-hidden="true"
                className={`inline-block w-2 h-2 rounded-full pulse-node shrink-0 ${ACCENT_BG[currentRegion.accent]} ${ACCENT_PULSE_VAR[currentRegion.accent]}`}
              />
              <span
                className={`font-mono text-[0.65rem] tracking-[0.15em] uppercase truncate ${ACCENT_TEXT[currentRegion.accent]}`}
              >
                {currentRegion.shortLabel}
              </span>
              <span
                ref={depthTextRef}
                className="font-mono text-[0.62rem] text-fg-muted shrink-0"
              >
                0%
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? "Expand neural locator" : "Collapse neural locator"}
              className="font-mono text-[0.62rem] tracking-[0.14em] uppercase text-fg-muted hover:text-fg-strong px-1.5 py-0.5 rounded border border-border-subtle cursor-pointer shrink-0"
            >
              {collapsed ? "MAP" : "HIDE"}
            </button>
          </div>

          {!collapsed && (
            <div className="mt-2.5 flex items-center gap-3">
              {/* Interactive 8-Node Cyber-Brain Reticle */}
              <div className="relative w-16 h-16 shrink-0">
                <svg
                  viewBox="0 0 100 104"
                  className="w-full h-full"
                  aria-hidden="true"
                >
                  <path
                    d="M50 8 C28 8 12 24 12 46 C12 64 24 78 38 82 L44 96 L56 96 L62 82 C76 78 88 64 88 46 C88 24 72 8 50 8 Z"
                    className="fill-surface-inset stroke-quaternary/45"
                    strokeWidth="1.5"
                  />
                  <line
                    x1="50"
                    y1="12"
                    x2="50"
                    y2="84"
                    className="stroke-quaternary/30"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <polyline
                    fill="none"
                    className="stroke-secondary/65"
                    strokeWidth="1.4"
                    points={BRAIN_REGIONS.map((r) => `${r.mapNode2D[0]},${r.mapNode2D[1]}`).join(" ")}
                  />
                  {BRAIN_REGIONS.map((region) => {
                    const isActive = region.id === currentRegion.id;
                    return (
                      <g key={region.id}>
                        <circle
                          cx={region.mapNode2D[0]}
                          cy={region.mapNode2D[1]}
                          r={isActive ? 7.5 : 4.2}
                          className={
                            isActive
                              ? "fill-quinary/30 stroke-quinary"
                              : "fill-surface stroke-quaternary/75"
                          }
                          strokeWidth={isActive ? 1.5 : 1.1}
                        />
                        <circle
                          cx={region.mapNode2D[0]}
                          cy={region.mapNode2D[1]}
                          r={isActive ? 3.2 : 2.1}
                          className={isActive ? "fill-quinary" : "fill-quaternary"}
                        />
                      </g>
                    );
                  })}
                </svg>

                {BRAIN_REGIONS.map((region) => (
                  <button
                    key={region.id}
                    type="button"
                    title={region.displayTitle}
                    aria-label={`Jump to ${region.displayTitle}`}
                    onClick={() => navigateToBrainRegion(region.id, "section")}
                    style={{
                      left: `${region.mapNode2D[0]}%`,
                      top: `${(region.mapNode2D[1] / 104) * 100}%`,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full cursor-pointer hover:ring-1 hover:ring-primary"
                  />
                ))}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-fg-strong truncate">
                  {currentRegion.displayTitle}
                </p>
                <p className="text-[0.68rem] text-fg-muted leading-snug line-clamp-2 mt-0.5">
                  {currentRegion.hardwareArchetype}
                </p>
                <p className="font-mono text-[0.58rem] tracking-[0.14em] uppercase text-fg-muted mt-1 truncate">
                  {currentRegion.waveformLabel}
                </p>
              </div>
            </div>
          )}
          </div>
        </aside>
      )}
    </>
  );
}
