"use client";

import { useSyncExternalStore } from "react";
import { BRAIN_REGION_BY_ID, BRAIN_REGIONS } from "@/data/profile";
import type { BrainDomainId, BrainRegionId, HardwareComponentCallout } from "@/data/types";

export interface TransientDiveState {
  continuousStop: number;
  heroProgress: number;
  pageProgress: number;
  scrollVelocity: number;
  readingBlend: number;
  activeRegionIndex: number;
}

export interface HoveredHardwarePayload {
  regionId: BrainRegionId;
  callout: HardwareComponentCallout;
  clientX: number;
  clientY: number;
}

export interface PulseBurstPayload {
  regionId: BrainRegionId;
  firedAt: number;
  count: number;
}

export interface BrainDiveUiSnapshot {
  stageMode: "hero" | "transit" | "section";
  activeRegionId: BrainRegionId | null;
  previewRegionId: BrainRegionId | null;
  hoveredDorsalDomain: BrainDomainId | null;
  hoveredHardware: HoveredHardwarePayload | null;
  pulseBurst: PulseBurstPayload | null;
}

interface CachedStopBounds {
  regionIndex: number;
  regionId: BrainRegionId;
  transitTop: number;
  transitBottom: number;
  sectionTop: number;
  sectionBottom: number;
}

interface CachedWaypoints {
  heroTop: number;
  heroBottom: number;
  maxScroll: number;
  stops: CachedStopBounds[];
}

const DEFAULT_TRANSIENT: TransientDiveState = {
  continuousStop: 0,
  heroProgress: 0,
  pageProgress: 0,
  scrollVelocity: 0,
  readingBlend: 0,
  activeRegionIndex: -1,
};

const SERVER_UI_SNAPSHOT: BrainDiveUiSnapshot = {
  stageMode: "hero",
  activeRegionId: null,
  previewRegionId: null,
  hoveredDorsalDomain: null,
  hoveredHardware: null,
  pulseBurst: null,
};

let transientState: TransientDiveState = { ...DEFAULT_TRANSIENT };
let uiSnapshot: BrainDiveUiSnapshot = { ...SERVER_UI_SNAPSHOT };
let lastHoverScrollY = 0;
let waypoints: CachedWaypoints = {
  heroTop: 0,
  heroBottom: 900,
  maxScroll: 1,
  stops: [],
};

const transientListeners = new Set<(state: TransientDiveState) => void>();
const uiListeners = new Set<() => void>();

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function notifyTransient(): void {
  for (const listener of transientListeners) {
    listener(transientState);
  }
}

function commitUiSnapshot(partial: Partial<BrainDiveUiSnapshot>): void {
  const next: BrainDiveUiSnapshot = {
    stageMode: partial.stageMode !== undefined ? partial.stageMode : uiSnapshot.stageMode,
    activeRegionId:
      partial.activeRegionId !== undefined ? partial.activeRegionId : uiSnapshot.activeRegionId,
    previewRegionId:
      partial.previewRegionId !== undefined ? partial.previewRegionId : uiSnapshot.previewRegionId,
    hoveredDorsalDomain:
      partial.hoveredDorsalDomain !== undefined
        ? partial.hoveredDorsalDomain
        : uiSnapshot.hoveredDorsalDomain,
    hoveredHardware:
      partial.hoveredHardware !== undefined ? partial.hoveredHardware : uiSnapshot.hoveredHardware,
    pulseBurst: partial.pulseBurst !== undefined ? partial.pulseBurst : uiSnapshot.pulseBurst,
  };

  const hoverSame =
    next.hoveredHardware === uiSnapshot.hoveredHardware ||
    (next.hoveredHardware !== null &&
      uiSnapshot.hoveredHardware !== null &&
      next.hoveredHardware.regionId === uiSnapshot.hoveredHardware.regionId &&
      next.hoveredHardware.callout.id === uiSnapshot.hoveredHardware.callout.id &&
      Math.abs(next.hoveredHardware.clientX - uiSnapshot.hoveredHardware.clientX) < 3 &&
      Math.abs(next.hoveredHardware.clientY - uiSnapshot.hoveredHardware.clientY) < 3);

  const burstSame =
    next.pulseBurst === uiSnapshot.pulseBurst ||
    (next.pulseBurst !== null &&
      uiSnapshot.pulseBurst !== null &&
      next.pulseBurst.count === uiSnapshot.pulseBurst.count);

  if (
    next.stageMode === uiSnapshot.stageMode &&
    next.activeRegionId === uiSnapshot.activeRegionId &&
    next.previewRegionId === uiSnapshot.previewRegionId &&
    next.hoveredDorsalDomain === uiSnapshot.hoveredDorsalDomain &&
    hoverSame &&
    burstSame
  ) {
    return;
  }

  uiSnapshot = next;
  for (const listener of uiListeners) {
    listener();
  }
}

function calibrateWaypoints(): void {
  if (typeof window === "undefined") return;
  const scrollY = window.scrollY;
  const vh = Math.max(1, window.innerHeight);

  const heroEl = document.querySelector<HTMLElement>("[data-brain-hero]");
  const heroRect = heroEl?.getBoundingClientRect();
  const heroTop = heroRect ? heroRect.top + scrollY : 0;
  const heroBottom = heroRect ? heroRect.bottom + scrollY : vh * 1.35;

  const stops: CachedStopBounds[] = [];
  for (let i = 0; i < BRAIN_REGIONS.length; i++) {
    const region = BRAIN_REGIONS[i];
    const transitEl = document.querySelector<HTMLElement>(
      `[data-synaptic-transit="${region.stopIndex}"]`
    );
    const sectionEl = document.getElementById(region.sectionId);

    const transitRect = transitEl?.getBoundingClientRect();
    const sectionRect = sectionEl?.getBoundingClientRect();

    const fallbackTop = heroBottom + i * vh * 1.1;
    const transitTop = transitRect ? transitRect.top + scrollY : fallbackTop;
    const transitBottom = transitRect ? transitRect.bottom + scrollY : transitTop + vh * 0.52;
    const sectionTop = sectionRect ? sectionRect.top + scrollY : transitBottom;
    const sectionBottom = sectionRect ? sectionRect.bottom + scrollY : sectionTop + vh * 0.7;

    stops.push({
      regionIndex: i,
      regionId: region.id,
      transitTop,
      transitBottom,
      sectionTop,
      sectionBottom,
    });
  }

  const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
  waypoints = { heroTop, heroBottom, maxScroll, stops };
}

function evaluateScroll(velocity: number): void {
  if (typeof window === "undefined") return;
  const scrollY = window.scrollY;
  const vh = Math.max(1, window.innerHeight);
  const focalY = scrollY + vh * 0.42;

  const heroRunway = Math.max(1, waypoints.heroBottom - waypoints.heroTop - vh);
  const heroProgress = clamp(
    waypoints.heroBottom - waypoints.heroTop > vh + 8
      ? (scrollY - waypoints.heroTop) / heroRunway
      : scrollY / Math.max(1, vh * 0.85),
    0,
    1
  );
  const pageProgress = clamp(scrollY / Math.max(1, waypoints.maxScroll), 0, 1);

  const stops = waypoints.stops;
  let continuousStop = heroProgress * 0.48;
  let readingBlend = 0;
  let activeRegionIndex = -1;
  let stageMode: "hero" | "transit" | "section" = "hero";

  if (stops.length > 0) {
    const firstTransitTop = stops[0].transitTop;
    if (focalY < firstTransitTop) {
      // Hero + entry dive down the open Longitudinal Fissure
      const entryT = clamp(
        (focalY - (waypoints.heroTop + vh * 0.42)) /
          Math.max(1, firstTransitTop - (waypoints.heroTop + vh * 0.42)),
        0,
        1
      );
      continuousStop = entryT * 0.48;
      readingBlend = 0;
      activeRegionIndex = -1;
      stageMode = "hero";
    } else {
      let matched = false;
      for (let i = 0; i < stops.length; i++) {
        const stop = stops[i];
        const stopNumber = i + 1;
        const transitStartStop = stopNumber - 0.52;

        if (focalY >= stop.transitTop && focalY < stop.transitBottom) {
          const tTransit = clamp(
            (focalY - stop.transitTop) / Math.max(1, stop.transitBottom - stop.transitTop),
            0,
            1
          );
          continuousStop = transitStartStop + tTransit * 0.52;
          // Drop readingBlend smoothly toward 0 inside transit windows so 3D hardware shines clearly
          readingBlend =
            i === 0 ? 0 : (1 - smoothstep(0.0, 0.35, tTransit)) * 0.45;
          activeRegionIndex = i;
          stageMode = "transit";
          matched = true;
          break;
        }

        const nextTransitTop =
          i + 1 < stops.length ? stops[i + 1].transitTop : stop.sectionBottom + vh * 0.5;
        if (focalY >= stop.transitBottom && focalY < nextTransitTop) {
          const tSection = clamp(
            (focalY - stop.sectionTop) / Math.max(1, nextTransitTop - stop.sectionTop),
            0,
            1
          );
          continuousStop = stopNumber + tSection * 0.48;
          // Hold crisp reading framing smoothly across the section body, easing out near the end
          readingBlend =
            smoothstep(0.0, 0.16, tSection) * (1 - smoothstep(0.84, 1.0, tSection) * 0.65);
          activeRegionIndex = i;
          stageMode = "section";
          matched = true;
          break;
        }
      }

      if (!matched) {
        const lastIdx = stops.length - 1;
        continuousStop = lastIdx + 1 + 0.48;
        readingBlend = 0.5;
        activeRegionIndex = lastIdx;
        stageMode = "section";
      }
    }
  }

  transientState = {
    continuousStop,
    heroProgress,
    pageProgress,
    scrollVelocity: velocity,
    readingBlend,
    activeRegionIndex,
  };
  notifyTransient();

  const activeRegionId =
    activeRegionIndex >= 0 && activeRegionIndex < BRAIN_REGIONS.length
      ? BRAIN_REGIONS[activeRegionIndex].id
      : null;

  const shouldClearHover =
    uiSnapshot.hoveredHardware !== null && Math.abs(scrollY - lastHoverScrollY) > 4;
  if (shouldClearHover) {
    if (typeof document !== "undefined") {
      document.body.style.cursor = "";
    }
    commitUiSnapshot({ stageMode, activeRegionId, hoveredHardware: null });
  } else {
    commitUiSnapshot({ stageMode, activeRegionId });
  }
}

export function initBrainDiveScrollTracker(): () => void {
  if (typeof window === "undefined") return () => {};

  let rafId = 0;
  let lastScrollY = window.scrollY;
  let lastTimestamp = performance.now();
  let decayTimeoutId: ReturnType<typeof setTimeout> | null = null;
  let recalibrateTimerId: ReturnType<typeof setTimeout> | null = null;

  const tick = () => {
    rafId = 0;
    const now = performance.now();
    const dt = Math.max(16, now - lastTimestamp);
    const dy = Math.abs(window.scrollY - lastScrollY);
    const vel = Math.min(3, (dy / dt) * 1.8);
    lastScrollY = window.scrollY;
    lastTimestamp = now;

    evaluateScroll(vel);

    if (decayTimeoutId) clearTimeout(decayTimeoutId);
    if (vel > 0.02) {
      decayTimeoutId = setTimeout(() => {
        transientState = { ...transientState, scrollVelocity: 0 };
        notifyTransient();
      }, 140);
    }
  };

  const scheduleMeasure = () => {
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const recalibrateAndMeasure = () => {
    calibrateWaypoints();
    scheduleMeasure();
  };

  calibrateWaypoints();
  evaluateScroll(0);

  // Re-calibrate shortly after mount for dynamic client sections / font layout settle
  recalibrateTimerId = setTimeout(recalibrateAndMeasure, 250);

  const mainEl = document.getElementById("main-content");
  let resizeObserver: ResizeObserver | null = null;
  if (mainEl && typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(() => {
      calibrateWaypoints();
      scheduleMeasure();
    });
    resizeObserver.observe(mainEl);
  }

  window.addEventListener("scroll", scheduleMeasure, { passive: true });
  window.addEventListener("resize", recalibrateAndMeasure, { passive: true });

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    if (decayTimeoutId) clearTimeout(decayTimeoutId);
    if (recalibrateTimerId) clearTimeout(recalibrateTimerId);
    resizeObserver?.disconnect();
    window.removeEventListener("scroll", scheduleMeasure);
    window.removeEventListener("resize", recalibrateAndMeasure);
  };
}

export function subscribeTransientDive(
  listener: (state: TransientDiveState) => void
): () => void {
  transientListeners.add(listener);
  return () => {
    transientListeners.delete(listener);
  };
}

export function getTransientDiveState(): TransientDiveState {
  return transientState;
}

function subscribeUi(listener: () => void): () => void {
  uiListeners.add(listener);
  return () => {
    uiListeners.delete(listener);
  };
}

function getUiSnapshot(): BrainDiveUiSnapshot {
  return uiSnapshot;
}

function getUiServerSnapshot(): BrainDiveUiSnapshot {
  return SERVER_UI_SNAPSHOT;
}

export function useBrainDiveUi(): BrainDiveUiSnapshot {
  return useSyncExternalStore(subscribeUi, getUiSnapshot, getUiServerSnapshot);
}

export function setPreviewBrainRegion(previewRegionId: BrainRegionId | null): void {
  commitUiSnapshot({ previewRegionId });
}

export function setHoveredDorsalDomain(hoveredDorsalDomain: BrainDomainId | null): void {
  commitUiSnapshot({ hoveredDorsalDomain });
}

export function setHoveredHardwareCallout(
  hoveredHardware: HoveredHardwarePayload | null
): void {
  if (hoveredHardware !== null && typeof window !== "undefined") {
    lastHoverScrollY = window.scrollY;
  }
  commitUiSnapshot({ hoveredHardware });
}

export function triggerHardwarePulseBurst(regionId: BrainRegionId): void {
  const prevCount = uiSnapshot.pulseBurst?.count ?? 0;
  commitUiSnapshot({
    pulseBurst: {
      regionId,
      firedAt: typeof performance !== "undefined" ? performance.now() : Date.now(),
      count: prevCount + 1,
    },
  });
}

let activeNavRafId = 0;

function cancelActiveScrollAnimation(): void {
  if (activeNavRafId) {
    cancelAnimationFrame(activeNavRafId);
    activeNavRafId = 0;
  }
}

export function navigateToBrainRegion(
  regionId: BrainRegionId,
  target: "transit" | "section" = "section"
): void {
  if (typeof window === "undefined") return;
  const region = BRAIN_REGION_BY_ID[regionId];
  if (!region) return;

  const getTargetTop = (): number | null => {
    const el =
      target === "transit"
        ? document.querySelector<HTMLElement>(`[data-synaptic-transit="${region.stopIndex}"]`)
        : document.getElementById(region.sectionId);
    if (!el) return null;
    const offset = target === "transit" ? 56 : 72;
    return Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset);
  };

  const initialTargetTop = getTargetTop();
  if (initialTargetTop === null) return;

  cancelActiveScrollAnimation();

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const startY = window.scrollY;
  if (reduced || Math.abs(initialTargetTop - startY) < 4) {
    window.scrollTo({ top: initialTargetTop, behavior: "instant" });
    return;
  }

  const durationMs = 650;
  const startTime = performance.now();

  const onUserInterrupt = () => {
    cancelActiveScrollAnimation();
  };

  window.addEventListener("wheel", onUserInterrupt, { passive: true, once: true });
  window.addEventListener("touchstart", onUserInterrupt, { passive: true, once: true });

  const step = (now: number) => {
    const elapsed = now - startTime;
    const t = clamp(elapsed / durationMs, 0, 1);
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const liveTargetTop = getTargetTop() ?? initialTargetTop;
    const nextY = startY + (liveTargetTop - startY) * eased;

    window.scrollTo({ top: nextY, behavior: "instant" });

    if (t < 1) {
      activeNavRafId = requestAnimationFrame(step);
    } else {
      activeNavRafId = 0;
      window.removeEventListener("wheel", onUserInterrupt);
      window.removeEventListener("touchstart", onUserInterrupt);
    }
  };

  activeNavRafId = requestAnimationFrame(step);
}
