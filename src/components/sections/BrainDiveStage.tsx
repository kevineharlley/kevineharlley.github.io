"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { computeHeroStageLayout } from "@/components/circuit/brainContours";
import { ClientChipScene } from "@/components/circuit/ClientChipScene";
import { EegHorizonWave } from "@/components/circuit/EegHorizonWave";
import type { BrainDomainId, BrainRegionId } from "@/components/circuit/types";
import { BRAIN_REGION_BY_ID } from "@/data/profile";
import {
  getTransientDiveState,
  initBrainDiveScrollTracker,
  navigateToBrainRegion,
  setHoveredDorsalDomain,
  subscribeTransientDive,
  useBrainDiveUi,
} from "@/lib/brainDiveStore";
import {
  getReducedMotionSnapshot,
  subscribeReducedMotion,
} from "@/lib/themeMotionStore";

export function BrainDiveStage() {
  const plane0Ref = useRef<HTMLDivElement>(null);
  const plane2Ref = useRef<HTMLDivElement>(null);
  const plane45Ref = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);
  const fallbackBoxRef = useRef<HTMLDivElement>(null);

  const [sceneReady, setSceneReady] = useState(false);
  const { activeRegionId, previewRegionId, hoveredDorsalDomain, inspect3dActive } =
    useBrainDiveUi();
  const inspect3dRef = useRef(inspect3dActive);

  const handleDomainChange = useCallback((domain: BrainDomainId | null) => {
    setHoveredDorsalDomain(domain);
  }, []);

  const handleDomainSelect = useCallback(
    (_domain: BrainDomainId, regionId?: BrainRegionId) => {
      if (regionId) {
        navigateToBrainRegion(regionId, "section");
      }
    },
    []
  );

  const handleReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  useEffect(() => {
    const cleanupTracker = initBrainDiveScrollTracker();
    return cleanupTracker;
  }, []);

  useEffect(() => {
    const applyTransforms = (
      pageProgress: number,
      continuousStop: number,
      readingBlend: number
    ) => {
      const reduced = getReducedMotionSnapshot();
      const heroWaveFade = 1 - Math.max(0, Math.min(1, (continuousStop - 0.5) / 0.42));
      if (!reduced) {
        // Plane 0 (0.12x) & Plane 2 (0.55x) & Plane 4.5 (1.25x) GPU compositor parallax
        if (plane0Ref.current) {
          plane0Ref.current.style.transform = `translate3d(0, ${(-pageProgress * 110).toFixed(2)}px, 0)`;
        }
        if (plane2Ref.current) {
          plane2Ref.current.style.transform = `translate3d(0, ${(-Math.sin(pageProgress * Math.PI * 2) * 34).toFixed(2)}px, 0)`;
          plane2Ref.current.style.opacity = `${((0.94 - readingBlend * 0.56) * heroWaveFade).toFixed(3)}`;
        }
        if (plane45Ref.current) {
          plane45Ref.current.style.transform = `translate3d(0, ${(-pageProgress * 165).toFixed(2)}px, 0)`;
        }
      } else {
        if (plane0Ref.current) plane0Ref.current.style.transform = "none";
        if (plane2Ref.current) {
          plane2Ref.current.style.transform = "none";
          plane2Ref.current.style.opacity = `${(0.55 * heroWaveFade).toFixed(3)}`;
        }
        if (plane45Ref.current) plane45Ref.current.style.transform = "none";
      }

      if (scrimRef.current) {
        scrimRef.current.style.opacity = `${(
          inspect3dRef.current ? 0 : readingBlend * 0.88
        ).toFixed(3)}`;
      }
      if (fallbackRef.current) {
        fallbackRef.current.style.opacity =
          continuousStop > 0.35 || sceneReady ? "0" : "1";
      }
    };

    const initial = getTransientDiveState();
    applyTransforms(initial.pageProgress, initial.continuousStop, initial.readingBlend);

    const unsubDive = subscribeTransientDive((dive) => {
      applyTransforms(dive.pageProgress, dive.continuousStop, dive.readingBlend);
    });
    const unsubMotion = subscribeReducedMotion(() => {
      const current = getTransientDiveState();
      applyTransforms(current.pageProgress, current.continuousStop, current.readingBlend);
    });

    return () => {
      unsubDive();
      unsubMotion();
    };
  }, [sceneReady]);

  useEffect(() => {
    const syncFallbackLayout = () => {
      const box = fallbackBoxRef.current;
      if (!box) return;
      const layout = computeHeroStageLayout(window.innerWidth, window.innerHeight);
      box.style.width = `${layout.sizePx.toFixed(1)}px`;
      box.style.height = `${layout.sizePx.toFixed(1)}px`;
      box.style.left = `${layout.leftPx.toFixed(1)}px`;
      box.style.top = `${layout.topPx.toFixed(1)}px`;
      box.style.transform = "none";
    };

    syncFallbackLayout();
    window.addEventListener("resize", syncFallbackLayout, { passive: true });
    return () => window.removeEventListener("resize", syncFallbackLayout);
  }, []);

  useEffect(() => {
    inspect3dRef.current = inspect3dActive;
    if (scrimRef.current) {
      const { readingBlend } = getTransientDiveState();
      scrimRef.current.style.opacity = `${(
        inspect3dActive ? 0 : readingBlend * 0.88
      ).toFixed(3)}`;
    }
  }, [inspect3dActive]);

  const effectiveRegionId = previewRegionId ?? activeRegionId;
  const effectiveMacroDomain: BrainDomainId | null = effectiveRegionId
    ? BRAIN_REGION_BY_ID[effectiveRegionId].macroDomainId
    : hoveredDorsalDomain;
  const waveId = effectiveRegionId ?? hoveredDorsalDomain;
  const activeFraming = effectiveRegionId
    ? BRAIN_REGION_BY_ID[effectiveRegionId].framingMode
    : "crown-wide";
  const scrimModeClass =
    activeFraming === "split-left"
      ? "stage-scrim-split-left"
      : activeFraming === "split-right"
        ? "stage-scrim-split-right"
        : "stage-scrim-center";

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-void"
    >
      {/* Plane 0 (0.12x): Black Opal Coordinate Grid & Deep Purple Core Aura */}
      <div
        ref={plane0Ref}
        className="pointer-events-none absolute -inset-24 will-change-transform"
      >
        <div className="absolute inset-0 opacity-15 bg-[linear-gradient(to_right,rgb(from_var(--color-quaternary)_r_g_b/0.09)_1px,transparent_1px),linear-gradient(to_bottom,rgb(from_var(--color-quaternary)_r_g_b/0.09)_1px,transparent_1px)] bg-[size:44px_44px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgb(from_var(--color-secondary)_r_g_b/0.26)_0%,rgb(from_var(--color-secondary-dark)_r_g_b/0.38)_34%,transparent_70%)] md:bg-[radial-gradient(circle_at_60%_46%,rgb(from_var(--color-secondary)_r_g_b/0.26)_0%,rgb(from_var(--color-secondary-dark)_r_g_b/0.38)_34%,transparent_70%)]" />
      </div>

      {/* Zero-CLS 1:1 Stacked 3/4 Crystal Cyber-Brain Fallback until WebGL textures upload */}
      <div
        ref={fallbackRef}
        className={`pointer-events-none absolute inset-0 z-[1] w-full h-full transition-opacity duration-500 motion-reduce:transition-none ${
          sceneReady ? "opacity-0" : "opacity-100"
        }`}
      >
        <div ref={fallbackBoxRef} className="hero-crystal-fallback-box">
          <picture className="block w-full h-full">
            <source srcSet="/brain/hero-fallback.avif" type="image/avif" />
            <img
              src="/brain/hero-fallback.webp"
              alt=""
              width={960}
              height={960}
              fetchPriority="high"
              decoding="async"
              className="block w-full h-full object-contain"
            />
          </picture>
        </div>
      </div>

      {/* Plane 2 (0.55x): Midground Live Domain/Region-Reactive EEG Oscilloscope Beam */}
      <div
        ref={plane2Ref}
        className="pointer-events-none absolute inset-x-0 top-0 bottom-0 z-[2] will-change-transform transition-opacity duration-200"
      >
        <EegHorizonWave activeDomainId={waveId} />
      </div>

      {/* Planes 1, 3, 4 (WebGL): Dorsal 4-Stratum Brain + Enclosed Sub-Cortical Computer Interior */}
      <div
        className={`absolute inset-0 z-[3] transition-opacity duration-500 motion-reduce:transition-none ${
          sceneReady ? "opacity-100" : "opacity-0"
        }`}
      >
        <ClientChipScene
          activeDomainId={effectiveMacroDomain}
          activeRegionId={previewRegionId}
          onDomainChange={handleDomainChange}
          onDomainSelect={handleDomainSelect}
          onReady={handleReady}
        />
      </div>

      {/* Plane 4.5 (1.25x): Subtle Foreground Depth Vignette & Adaptive Readability Scrim */}
      <div
        ref={plane45Ref}
        className="pointer-events-none absolute -inset-28 z-[4] opacity-25 will-change-transform"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_25%,rgb(from_var(--color-tertiary)_r_g_b/0.06)_0%,transparent_38%),radial-gradient(circle_at_80%_75%,rgb(from_var(--color-secondary)_r_g_b/0.08)_0%,transparent_44%)]" />
      </div>

      <div
        ref={scrimRef}
        className={`pointer-events-none absolute inset-0 z-[5] ${scrimModeClass} opacity-0 transition-opacity duration-200`}
      />
    </div>
  );
}
