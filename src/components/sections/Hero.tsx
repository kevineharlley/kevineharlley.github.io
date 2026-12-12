"use client";

import { useEffect, useState } from "react";
import { BRAIN_REGION_BY_ID, BRAIN_REGIONS, heroContent } from "@/data/profile";
import type { BrainDomainId } from "@/data/types";
import {
  ACCENT_BG,
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_CHIP_BORDER,
  ACCENT_GLOW_TEXT,
  ACCENT_PULSE_VAR,
  ACCENT_TEXT,
  type Accent,
} from "@/lib/accent";
import {
  navigateToBrainRegion,
  setHoveredDorsalDomain,
  subscribeTransientDive,
  useBrainDiveUi,
} from "@/lib/brainDiveStore";

interface DorsalReticleSpec {
  domainId: BrainDomainId;
  label: string;
  positionClass: string;
}

const DORSAL_RETICLES: readonly DorsalReticleSpec[] = [
  {
    domainId: "hub",
    label: "About",
    positionClass: "left-[53%] top-[51%]",
  },
  {
    domainId: "frontal",
    label: "Experience",
    positionClass: "left-[64%] top-[24%]",
  },
  {
    domainId: "parietal",
    label: "Competencies",
    positionClass: "left-[33%] top-[48%]",
  },
  {
    domainId: "temporal",
    label: "Skills",
    positionClass: "left-[19%] top-[63%]",
  },
  {
    domainId: "occipital",
    label: "Portfolio",
    positionClass: "left-[65%] top-[68%]",
  },
];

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
      : "primary";

  const chipCardVariant =
    previewRegion || dorsalDomain ? ACCENT_CHIP_BORDER[hudAccent] : "";

  const telemetryLine = previewRegion
    ? `${previewRegion.displayTitle} — ${previewRegion.hardwareArchetype}`
    : dorsalDomain
      ? `${dorsalDomain.shortLabel} — ${dorsalDomain.label}`
      : heroContent.defaultTelemetry;

  const reticlesVisible = heroStageIndex === 0;

  return (
    <section
      data-brain-hero
      aria-label="Hero"
      className="relative w-full h-[135svh] motion-reduce:h-svh pointer-events-none"
    >
      <div className="sticky top-0 w-full h-svh min-h-[36rem] pt-16 pb-3 px-3 sm:px-6 md:pt-20 md:pb-6 md:px-10 flex flex-col">
        <div className="relative flex-1 w-full rounded-2xl border border-border-subtle/70">
          {/* Subtle Interactive 3D Brain Labels */}
          <div
            aria-hidden={!reticlesVisible}
            className={`pointer-events-none absolute inset-0 z-[5] transition-opacity duration-300 ${
              reticlesVisible ? "opacity-100" : "opacity-0"
            }`}
          >
            {DORSAL_RETICLES.map((reticle) => {
              const domain = heroContent.domains[reticle.domainId];
              const targetRegionId =
                BRAIN_REGIONS.find((r) => r.sectionId === domain.targetSection)?.id ??
                "thalamus";
              const isHovered = hoveredDorsalDomain === reticle.domainId;

              return (
                <button
                  key={reticle.domainId}
                  type="button"
                  data-ui-surface
                  disabled={!reticlesVisible}
                  onMouseEnter={() => setHoveredDorsalDomain(reticle.domainId)}
                  onMouseLeave={() => setHoveredDorsalDomain(null)}
                  onFocus={() => setHoveredDorsalDomain(reticle.domainId)}
                  onBlur={() => setHoveredDorsalDomain(null)}
                  onClick={() => navigateToBrainRegion(targetRegionId, "section")}
                  aria-label={`${domain.shortLabel} — ${domain.label}`}
                  className={`hidden md:flex ${
                    reticlesVisible ? "pointer-events-auto" : "pointer-events-none"
                  } absolute -translate-x-1/2 -translate-y-1/2 ${
                    reticle.positionClass
                  } group items-center gap-2 px-3 py-1.5 rounded-full bg-surface/75 backdrop-blur-md border transition-all duration-150 cursor-pointer ${
                    isHovered
                      ? `${ACCENT_BORDER[domain.accent]} ${ACCENT_BG_SOFT[domain.accent]} scale-105`
                      : "border-border-subtle hover:bg-surface/90"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-1.5 h-1.5 rounded-full pulse-node shrink-0 ${ACCENT_BG[domain.accent]} ${ACCENT_PULSE_VAR[domain.accent]}`}
                  />
                  <span
                    className={`font-mono text-[0.66rem] tracking-[0.12em] uppercase whitespace-nowrap ${
                      isHovered
                        ? `${ACCENT_TEXT[domain.accent]} ${ACCENT_GLOW_TEXT[domain.accent]}`
                        : "text-fg-strong"
                    }`}
                  >
                    {reticle.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Executive Architect Identity Card & Bottom Telemetry Strip */}
          <div className="pointer-events-none relative z-10 flex flex-col justify-between w-full h-full p-3 sm:p-5 md:p-7">
            <div
              data-ui-surface
              className={`pointer-events-auto chip-card ${chipCardVariant} rounded-xl px-4 py-3.5 sm:px-5 sm:py-4 max-w-xl transition-colors duration-200`}
            >
              <div className="flex items-center gap-2 min-w-0 mb-1.5">
                <span
                  aria-hidden="true"
                  className={`inline-block w-2 h-2 rounded-full pulse-node shrink-0 ${ACCENT_BG[hudAccent]} ${ACCENT_PULSE_VAR[hudAccent]}`}
                />
                <p
                  aria-live="polite"
                  className={`font-mono text-[0.65rem] sm:text-xs tracking-[0.08em] leading-snug ${
                    previewRegion || dorsalDomain ? ACCENT_TEXT[hudAccent] : "text-fg-muted"
                  }`}
                >
                  {telemetryLine}
                </p>
              </div>

              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-fg-strong">
                {heroContent.name}
              </h1>

              <p className="mt-0.5 text-xs sm:text-sm font-medium text-primary-fg">
                {heroContent.tagline}
              </p>

              <p className="mt-2.5 text-xs sm:text-sm text-fg leading-relaxed">
                {heroContent.thesis}
              </p>

              {/* High-Intent Executive CTAs */}
              <div className="flex flex-wrap items-center gap-2.5 mt-4 pt-3 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() =>
                    navigateToBrainRegion(heroContent.primaryCta.targetRegionId, "section")
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-9 rounded-md border border-primary/55 bg-primary-soft text-primary-fg font-mono text-xs tracking-[0.1em] uppercase transition-colors duration-150 hover:border-primary hover:bg-primary/20 cursor-pointer"
                >
                  <span>{heroContent.primaryCta.label}</span>
                  <span aria-hidden="true">→</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    navigateToBrainRegion(heroContent.secondaryCta.targetRegionId, "section")
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-9 rounded-md border border-border-subtle bg-surface-inset/70 text-fg-strong font-mono text-xs tracking-[0.1em] uppercase transition-colors duration-150 hover:border-secondary hover:text-secondary-fg cursor-pointer"
                >
                  <span>{heroContent.secondaryCta.label}</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>

            {/* Bottom Proof Strip & Central Scroll Prompt */}
            <div className="w-full flex flex-col md:grid md:grid-cols-[1fr_auto_1fr] items-center md:items-end gap-3">
              <div
                data-ui-surface
                className="pointer-events-auto md:justify-self-start rounded-lg bg-surface/80 backdrop-blur-md border border-border-subtle px-3 py-1.5 font-mono text-[0.62rem] sm:text-[0.68rem] tracking-[0.06em] text-fg-muted flex flex-wrap items-center justify-center md:justify-start gap-x-2 gap-y-0.5"
              >
                {heroContent.proofAnchors.map((anchor, idx) => (
                  <span key={anchor} className="inline-flex items-center gap-2">
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-fg-muted/60">
                        ·
                      </span>
                    )}
                    <span className="text-fg-strong whitespace-nowrap">{anchor}</span>
                  </span>
                ))}
              </div>

              <div className="justify-self-center flex flex-col items-center gap-1 -mb-3 sm:-mb-5 md:-mb-7">
                <span className="text-xs tracking-[0.2em] uppercase font-mono text-fg-muted">
                  {heroContent.scrollPrompt}
                </span>
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rotate-45 border transition-colors duration-200 ${
                    uplinkEngaged
                      ? "border-primary bg-primary-soft"
                      : "border-border-subtle bg-surface-inset"
                  }`}
                />
                <span
                  aria-hidden="true"
                  className={`block w-0.5 h-6 sm:h-8 bg-linear-to-b from-primary/80 via-secondary/60 to-transparent transition-opacity duration-200 ${
                    uplinkEngaged ? "opacity-100" : "opacity-55"
                  }`}
                />
              </div>

              <div aria-hidden="true" className="hidden md:block" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
