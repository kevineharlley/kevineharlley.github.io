"use client";

import { useEffect, useState } from "react";
import { BRAIN_REGION_BY_ID } from "@/data/profile";
import type { BrainRegionId } from "@/data/types";
import {
  ACCENT_BG,
  ACCENT_BG_SOFT,
  ACCENT_BORDER_SOFT,
  ACCENT_CHIP_BORDER,
  ACCENT_PULSE_VAR,
  ACCENT_TEXT,
} from "@/lib/accent";
import { useBrainDiveUi } from "@/lib/brainDiveStore";

export function isSubModuleActive(
  regionId: BrainRegionId,
  index: number,
  activeSubModule: { regionId: BrainRegionId; index: number } | null,
  hoveredSubModule: { regionId: BrainRegionId; index: number; source: "2d" | "3d" } | null
): boolean {
  if (hoveredSubModule?.regionId === regionId) {
    return hoveredSubModule.index === index;
  }
  return activeSubModule?.regionId === regionId && activeSubModule.index === index;
}

interface ViewportBounds {
  width: number;
  height: number;
}

function clampCoord(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, Math.max(min, max)));
}

/** Edge-clamped floating readout displaying the hovered 3D silicon-neuron sub-assembly. */
export function HardwareCalloutOverlay() {
  const { hoveredHardware, inspectedPart, stageMode } = useBrainDiveUi();
  const [viewport, setViewport] = useState<ViewportBounds>({
    width: 1280,
    height: 800,
  });

  useEffect(() => {
    const syncViewport = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    syncViewport();
    window.addEventListener("resize", syncViewport, { passive: true });
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  if (!hoveredHardware || stageMode === "hero") {
    return null;
  }

  const region = BRAIN_REGION_BY_ID[hoveredHardware.regionId];
  if (!region) {
    return null;
  }

  const { callout, subModule, clientX, clientY } = hoveredHardware;
  const accent = region.accent;
  const isActiveInspection =
    inspectedPart?.regionId === hoveredHardware.regionId &&
    inspectedPart?.partRole === callout.partRole;

  const badgeText = subModule ? subModule.badge : callout.roleBadge;
  const titleText = subModule ? subModule.title : callout.partName;
  const specText = subModule ? subModule.specTag : callout.specTag;
  const actionHint = subModule ? "Click to jump to section →" : "Click to pulse";

  const left = clampCoord(clientX + 18, 16, viewport.width - 310);
  const top = clampCoord(clientY - 18, 72, viewport.height - 132);

  return (
    <div
      role="tooltip"
      data-inspected={isActiveInspection ? "true" : undefined}
      style={{ left: `${left}px`, top: `${top}px` }}
      className="pointer-events-none fixed z-40 w-[min(18.5rem,calc(100vw-2rem))]"
    >
      <div
        className={`chip-card ${ACCENT_CHIP_BORDER[accent]} rounded-xl px-3.5 py-2.5 shadow-2xl transition-opacity duration-150 motion-reduce:transition-none`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full shrink-0 pulse-node ${ACCENT_BG[accent]} ${ACCENT_PULSE_VAR[accent]}`}
            />
            <span className="font-mono text-[0.62rem] tracking-[0.12em] uppercase text-fg-muted truncate">
              {region.displayTitle}
            </span>
          </div>
          <span
            className={`shrink-0 font-mono text-[0.6rem] tracking-[0.12em] uppercase px-1.5 py-0.5 rounded border ${ACCENT_BORDER_SOFT[accent]} ${ACCENT_BG_SOFT[accent]} ${ACCENT_TEXT[accent]}`}
          >
            {badgeText}
          </span>
        </div>

        <p className="mt-1.5 text-xs font-semibold text-fg-strong leading-snug">
          {titleText}
        </p>

        <div className="mt-1 flex items-center justify-between gap-2 text-[0.66rem] font-mono">
          <span className={`${ACCENT_TEXT[accent]} truncate`}>{specText}</span>
          <span className="shrink-0 text-fg-muted/90">{actionHint}</span>
        </div>
      </div>
    </div>
  );
}
