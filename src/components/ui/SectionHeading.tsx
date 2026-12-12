"use client";

import type { BrainRegionId, SectionFramingMode } from "@/data/types";
import {
  ACCENT_BG,
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_GLOW_TEXT,
  ACCENT_TEXT,
  type Accent,
} from "@/lib/accent";
import { toggleInspect3dMode, useBrainDiveUi } from "@/lib/brainDiveStore";

type SectionHeadingProps = {
  title: string;
  accent: Accent;
  stratum?: string;
  regionId?: BrainRegionId;
  framingMode?: SectionFramingMode;
};

export function SectionHeading({
  title,
  accent,
  regionId,
  framingMode = "crown-wide",
}: SectionHeadingProps) {
  const { inspect3dActive } = useBrainDiveUi();
  const isCentered = framingMode === "terminal-dock" || framingMode === "crown-wide";

  return (
    <div
      data-ui-surface
      className={`pointer-events-auto mb-8 rounded-2xl px-4 py-3 -mx-4 neural-readability-scrim flex flex-col gap-3 ${
        isCentered
          ? "items-center text-center"
          : "items-start text-left sm:flex-row sm:items-end sm:justify-between"
      }`}
    >
      <div className={`flex flex-col ${isCentered ? "items-center" : "items-start"}`}>
        <h2
          className={`text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight ${ACCENT_TEXT[accent]} ${ACCENT_GLOW_TEXT[accent]}`}
        >
          {title}
        </h2>
        <span
          aria-hidden="true"
          className={`mt-3 block h-0.5 w-12 rounded-full ${ACCENT_BG[accent]} opacity-70`}
        />
      </div>

      {regionId && (
        <button
          type="button"
          onClick={() => toggleInspect3dMode()}
          aria-pressed={inspect3dActive}
          className={`inline-flex items-center gap-1.5 min-h-8 px-3 py-1 rounded-full border font-mono text-[11px] tracking-[0.12em] uppercase transition-colors duration-150 shrink-0 cursor-pointer ${
            inspect3dActive
              ? `${ACCENT_BORDER[accent]} ${ACCENT_BG_SOFT[accent]} ${ACCENT_TEXT[accent]}`
              : "border-border-subtle bg-surface/80 backdrop-blur-md text-fg-muted hover:text-fg-strong hover:border-fg-muted/60"
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full ${
              inspect3dActive ? ACCENT_BG[accent] : "bg-fg-muted"
            }`}
          />
          <span>{inspect3dActive ? "Exit 3D View" : "Inspect 3D"}</span>
        </button>
      )}
    </div>
  );
}
