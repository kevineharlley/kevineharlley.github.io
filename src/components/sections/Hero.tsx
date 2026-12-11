"use client";

import { useEffect, useState } from "react";
import { BRAIN_REGION_BY_ID, BRAIN_REGIONS, heroContent } from "@/data/profile";
import {
  ACCENT_BG,
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_BORDER_SOFT,
  ACCENT_CHIP_BORDER,
  ACCENT_GLOW_TEXT,
  ACCENT_PULSE_VAR,
  ACCENT_TEXT,
  type Accent,
} from "@/lib/accent";
import {
  navigateToBrainRegion,
  setPreviewBrainRegion,
  subscribeTransientDive,
  useBrainDiveUi,
} from "@/lib/brainDiveStore";

export function Hero() {
  const { previewRegionId, hoveredDorsalDomain } = useBrainDiveUi();
  const [heroStageIndex, setHeroStageIndex] = useState(0);
  const [uplinkEngaged, setUplinkEngaged] = useState(false);

  useEffect(() => {
    return subscribeTransientDive((dive) => {
      const p = dive.heroProgress;
      const nextStage = p < 0.34 ? 0 : p < 0.72 ? 1 : 2;
      const nextUplink = p > 0.65;
      setHeroStageIndex((prev) => (prev === nextStage ? prev : nextStage));
      setUplinkEngaged((prev) => (prev === nextUplink ? prev : nextUplink));
    });
  }, []);

  const previewRegion = previewRegionId ? BRAIN_REGION_BY_ID[previewRegionId] : null;
  const dorsalDomain = hoveredDorsalDomain
    ? heroContent.domains[hoveredDorsalDomain]
    : null;

  const hudAccent: Accent = previewRegion
    ? previewRegion.accent
    : dorsalDomain
      ? dorsalDomain.accent
      : "quaternary";

  const chipCardVariant =
    previewRegion || dorsalDomain
      ? ACCENT_CHIP_BORDER[hudAccent]
      : "chip-card-quaternary";

  const telemetryLine = previewRegion
    ? `${previewRegion.stratumCode} // ${previewRegion.hardwareArchetype}`
    : dorsalDomain
      ? `${dorsalDomain.stratum} // ${dorsalDomain.label}`
      : heroContent.defaultTelemetry;

  const waveformLabel = previewRegion
    ? previewRegion.waveformLabel
    : dorsalDomain
      ? dorsalDomain.waveformLabel
      : null;

  return (
    <section
      data-brain-hero
      aria-label="Hero"
      className="relative w-full h-[135svh] motion-reduce:h-svh pointer-events-none"
    >
      <div className="sticky top-0 w-full h-svh min-h-[36rem] pt-16 pb-3 px-3 sm:px-6 md:pt-20 md:pb-6 md:px-10 flex flex-col">
        <div className="relative flex-1 w-full rounded-2xl border border-border-subtle/60">
          {/* Plane 5: Interactive Glass HUD, 8-Region Brain Switcher & Fissure Dive Uplink */}
          <div className="pointer-events-none relative z-10 flex flex-col justify-between w-full h-full p-3 sm:p-5 md:p-7">
            <div
              data-ui-surface
              className={`pointer-events-auto chip-card ${chipCardVariant} rounded-xl px-4 py-3 sm:px-5 sm:py-4 max-w-2xl transition-colors duration-200`}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`inline-block w-2 h-2 rounded-full pulse-node shrink-0 ${ACCENT_BG[hudAccent]} ${ACCENT_PULSE_VAR[hudAccent]}`}
                  />
                  <p
                    aria-live="polite"
                    className={`font-mono text-[0.65rem] sm:text-xs tracking-[0.14em] uppercase leading-snug ${ACCENT_TEXT[hudAccent]}`}
                  >
                    {telemetryLine}
                  </p>
                </div>

                {/* 3-Stage Dorsal Explosion Depth Indicator */}
                <div
                  aria-label="Active parallax depth"
                  className="hidden sm:flex items-center gap-1.5 font-mono text-[0.62rem] tracking-[0.18em]"
                >
                  {(["SURFACE", "SUBSTRATE", "SIGNAL"] as const).map((stage, idx) => (
                    <span key={stage} className="flex items-center gap-1.5">
                      {idx > 0 && (
                        <span aria-hidden="true" className="text-fg-muted">
                          ·
                        </span>
                      )}
                      <span
                        className={
                          heroStageIndex === idx
                            ? "text-quaternary-fg glow-quaternary font-semibold"
                            : "text-fg-muted"
                        }
                      >
                        {stage}
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-fg-strong">
                {heroContent.name}
              </h1>

              <div className="flex flex-wrap items-center justify-between gap-2 mt-0.5">
                <p className="text-xs sm:text-sm text-fg-muted">
                  {heroContent.tagline}
                </p>
                {waveformLabel && (
                  <span
                    className={`font-mono text-[0.64rem] tracking-[0.14em] uppercase ${ACCENT_TEXT[hudAccent]}`}
                  >
                    {waveformLabel}
                  </span>
                )}
              </div>

              {/* 8-Section Architecture Switcher */}
              <nav
                aria-label="Portfolio sections"
                className="flex flex-wrap gap-1.5 mt-3 pt-2.5 border-t border-border-subtle"
              >
                {BRAIN_REGIONS.map((region) => {
                  const isHighlighted =
                    previewRegionId === region.id ||
                    (!previewRegionId && hoveredDorsalDomain === region.macroDomainId);
                  const borderClass = isHighlighted
                    ? ACCENT_BORDER[region.accent]
                    : ACCENT_BORDER_SOFT[region.accent];
                  const bgClass = isHighlighted
                    ? ACCENT_BG_SOFT[region.accent]
                    : "bg-surface-inset";
                  const glowClass = isHighlighted
                    ? ACCENT_GLOW_TEXT[region.accent]
                    : "";

                  return (
                    <button
                      key={region.id}
                      type="button"
                      onMouseEnter={() => setPreviewBrainRegion(region.id)}
                      onMouseLeave={() => setPreviewBrainRegion(null)}
                      onFocus={() => setPreviewBrainRegion(region.id)}
                      onBlur={() => setPreviewBrainRegion(null)}
                      onClick={() => navigateToBrainRegion(region.id, "section")}
                      aria-label={`${region.displayTitle} — ${region.hardwareArchetype}`}
                      className={`px-2 py-1 min-h-7 rounded border font-mono text-[0.62rem] tracking-[0.12em] uppercase transition-colors duration-150 cursor-pointer ${borderClass} ${bgClass} ${ACCENT_TEXT[region.accent]} ${glowClass}`}
                    >
                      {region.shortLabel}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Bottom Fissure Dive Uplink Conduit */}
            <div className="self-center flex flex-col items-center gap-1 -mb-3 sm:-mb-5 md:-mb-7">
              <span className="text-xs tracking-[0.25em] font-mono text-quaternary-fg">
                {heroContent.scrollPrompt}
              </span>
              <span
                aria-hidden="true"
                className={`w-2 h-2 rotate-45 border transition-colors duration-200 ${
                  uplinkEngaged
                    ? "border-quinary bg-quinary-soft"
                    : "border-quaternary bg-quaternary-soft"
                }`}
              />
              <span
                aria-hidden="true"
                className={`block w-0.5 h-6 sm:h-8 bg-linear-to-b from-quaternary via-quinary to-quaternary transition-opacity duration-200 ${
                  uplinkEngaged ? "opacity-100" : "opacity-55"
                }`}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
