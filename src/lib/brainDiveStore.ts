"use client";

import { useSyncExternalStore } from "react";
import { BRAIN_REGION_BY_ID, BRAIN_REGIONS } from "@/data/profile";
import type {
  BrainDomainId,
  BrainRegionId,
  HardwareComponentCallout,
  NeuralPartRole,
  SubModuleCallout,
} from "@/data/types";
import { getReducedMotionSnapshot, wakeFrameGovernor } from "./themeMotionStore";

export interface TransientDiveState {
  continuousStop: number;
  heroProgress: number;
  pageProgress: number;
  scrollVelocity: number;
  readingBlend: number;
  activeRegionIndex: number;
  activeSubModuleIndex: number;
  scrollSubModuleFloat: number;
}

export interface HoveredHardwarePayload {
  regionId: BrainRegionId;
  callout: HardwareComponentCallout;
  subModule?: SubModuleCallout;
  clientX: number;
  clientY: number;
}

export interface SubModuleRef {
  regionId: BrainRegionId;
  index: number;
}

export interface HoveredSubModulePayload extends SubModuleRef {
  source: "2d" | "3d";
}

export interface PulseBurstPayload {
  regionId: BrainRegionId;
  firedAt: number;
  count: number;
}

export interface InspectedSchematicPart {
  regionId: BrainRegionId;
  partRole: NeuralPartRole;
  source: "2d" | "3d";
}

export interface BrainDiveUiSnapshot {
  stageMode: "hero" | "transit" | "section";
  activeRegionId: BrainRegionId | null;
  previewRegionId: BrainRegionId | null;
  hoveredDorsalDomain: BrainDomainId | null;
  hoveredHardware: HoveredHardwarePayload | null;
  inspectedPart: InspectedSchematicPart | null;
  pulseBurst: PulseBurstPayload | null;
  inspect3dActive: boolean;
  activeSubModule: SubModuleRef | null;
  hoveredSubModule: HoveredSubModulePayload | null;
}

interface CachedSubModuleBounds {
  index: number;
  top: number;
  bottom: number;
}

interface CachedStopBounds {
  regionIndex: number;
  regionId: BrainRegionId;
  transitTop: number;
  transitBottom: number;
  sectionTop: number;
  sectionBottom: number;
  subModules: CachedSubModuleBounds[];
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
  activeSubModuleIndex: 0,
  scrollSubModuleFloat: 0,
};

const SERVER_UI_SNAPSHOT: BrainDiveUiSnapshot = {
  stageMode: "hero",
  activeRegionId: null,
  previewRegionId: null,
  hoveredDorsalDomain: null,
  hoveredHardware: null,
  inspectedPart: null,
  pulseBurst: null,
  inspect3dActive: false,
  activeSubModule: null,
  hoveredSubModule: null,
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
    inspectedPart:
      partial.inspectedPart !== undefined ? partial.inspectedPart : uiSnapshot.inspectedPart,
    pulseBurst: partial.pulseBurst !== undefined ? partial.pulseBurst : uiSnapshot.pulseBurst,
    inspect3dActive:
      partial.inspect3dActive !== undefined
        ? partial.inspect3dActive
        : uiSnapshot.inspect3dActive,
    activeSubModule:
      partial.activeSubModule !== undefined
        ? partial.activeSubModule
        : uiSnapshot.activeSubModule,
    hoveredSubModule:
      partial.hoveredSubModule !== undefined
        ? partial.hoveredSubModule
        : uiSnapshot.hoveredSubModule,
  };

  const hoverSame =
    next.hoveredHardware === uiSnapshot.hoveredHardware ||
    (next.hoveredHardware !== null &&
      uiSnapshot.hoveredHardware !== null &&
      next.hoveredHardware.regionId === uiSnapshot.hoveredHardware.regionId &&
      next.hoveredHardware.callout.id === uiSnapshot.hoveredHardware.callout.id &&
      next.hoveredHardware.subModule?.anchorId === uiSnapshot.hoveredHardware.subModule?.anchorId &&
      Math.abs(next.hoveredHardware.clientX - uiSnapshot.hoveredHardware.clientX) < 3 &&
      Math.abs(next.hoveredHardware.clientY - uiSnapshot.hoveredHardware.clientY) < 3);

  const inspectedSame =
    next.inspectedPart === uiSnapshot.inspectedPart ||
    (next.inspectedPart !== null &&
      uiSnapshot.inspectedPart !== null &&
      next.inspectedPart.regionId === uiSnapshot.inspectedPart.regionId &&
      next.inspectedPart.partRole === uiSnapshot.inspectedPart.partRole &&
      next.inspectedPart.source === uiSnapshot.inspectedPart.source);

  const burstSame =
    next.pulseBurst === uiSnapshot.pulseBurst ||
    (next.pulseBurst !== null &&
      uiSnapshot.pulseBurst !== null &&
      next.pulseBurst.count === uiSnapshot.pulseBurst.count);

  const activeSubSame =
    next.activeSubModule === uiSnapshot.activeSubModule ||
    (next.activeSubModule !== null &&
      uiSnapshot.activeSubModule !== null &&
      next.activeSubModule.regionId === uiSnapshot.activeSubModule.regionId &&
      next.activeSubModule.index === uiSnapshot.activeSubModule.index);

  const hoveredSubSame =
    next.hoveredSubModule === uiSnapshot.hoveredSubModule ||
    (next.hoveredSubModule !== null &&
      uiSnapshot.hoveredSubModule !== null &&
      next.hoveredSubModule.regionId === uiSnapshot.hoveredSubModule.regionId &&
      next.hoveredSubModule.index === uiSnapshot.hoveredSubModule.index &&
      next.hoveredSubModule.source === uiSnapshot.hoveredSubModule.source);

  if (
    next.stageMode === uiSnapshot.stageMode &&
    next.activeRegionId === uiSnapshot.activeRegionId &&
    next.previewRegionId === uiSnapshot.previewRegionId &&
    next.hoveredDorsalDomain === uiSnapshot.hoveredDorsalDomain &&
    next.inspect3dActive === uiSnapshot.inspect3dActive &&
    hoverSame &&
    inspectedSame &&
    burstSame &&
    activeSubSame &&
    hoveredSubSame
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
    const transitBottom = transitRect ? transitRect.bottom + scrollY : transitTop + vh * 0.24;
    const sectionTop = sectionRect ? sectionRect.top + scrollY : transitBottom;
    const sectionBottom = sectionRect ? sectionRect.bottom + scrollY : sectionTop + vh * 0.7;

    const subModules: CachedSubModuleBounds[] = [];
    const subEls = document.querySelectorAll<HTMLElement>(
      `[data-sub-module^="${region.id}:"]`
    );
    for (const subEl of subEls) {
      const rawIdx = subEl.dataset.subModule?.split(":")[1];
      const idx = rawIdx !== undefined ? Number.parseInt(rawIdx, 10) : Number.NaN;
      if (!Number.isFinite(idx)) continue;
      const subRect = subEl.getBoundingClientRect();
      subModules.push({
        index: idx,
        top: subRect.top + scrollY,
        bottom: subRect.bottom + scrollY,
      });
    }
    subModules.sort((a, b) => a.index - b.index);

    stops.push({
      regionIndex: i,
      regionId: region.id,
      transitTop,
      transitBottom,
      sectionTop,
      sectionBottom,
      subModules,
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

  const firstStop = waypoints.stops[0];
  const effectiveRunway = firstStop
    ? Math.max(vh * 0.28, firstStop.transitTop - waypoints.heroTop - vh * 0.58)
    : Math.max(vh * 0.28, waypoints.heroBottom - waypoints.heroTop - vh);
  const heroProgress = clamp((scrollY - waypoints.heroTop) / effectiveRunway, 0, 1);
  const pageProgress = clamp(scrollY / Math.max(1, waypoints.maxScroll), 0, 1);

  const stops = waypoints.stops;
  let continuousStop = heroProgress * 0.48;
  let readingBlend = 0;
  let activeRegionIndex = -1;
  let activeSubModuleIndex = 0;
  let scrollSubModuleFloat = 0;
  let stageMode: "hero" | "transit" | "section" = "hero";

  const resolveSubModuleProgress = (
    subs: readonly CachedSubModuleBounds[],
    y: number
  ): { index: number; floatPos: number } => {
    if (subs.length === 0) return { index: 0, floatPos: 0 };
    if (subs.length === 1) return { index: subs[0].index, floatPos: subs[0].index };

    let resolvedIndex = subs[0].index;
    for (let j = 0; j < subs.length; j++) {
      const s = subs[j];
      if (y >= s.top && y <= s.bottom) {
        resolvedIndex = s.index;
        break;
      }
      if (y >= s.top) {
        resolvedIndex = s.index;
      }
    }

    const firstMid = (subs[0].top + subs[0].bottom) * 0.5;
    if (y <= firstMid) {
      return { index: resolvedIndex, floatPos: subs[0].index };
    }
    const last = subs[subs.length - 1];
    const lastMid = (last.top + last.bottom) * 0.5;
    if (y >= lastMid) {
      return { index: resolvedIndex, floatPos: last.index };
    }

    let floatPos = resolvedIndex;
    for (let j = 0; j < subs.length - 1; j++) {
      const a = subs[j];
      const b = subs[j + 1];
      const midA = (a.top + a.bottom) * 0.5;
      const midB = (b.top + b.bottom) * 0.5;
      if (y >= midA && y <= midB) {
        const t = clamp((y - midA) / Math.max(1, midB - midA), 0, 1);
        floatPos = a.index + (b.index - a.index) * t;
        break;
      }
    }

    return { index: resolvedIndex, floatPos };
  };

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
          // Hold crisp reading framing steadily across the section body, easing out near the end
          readingBlend =
            smoothstep(0.0, 0.05, tSection) * (1 - smoothstep(0.93, 1.0, tSection) * 0.65);
          activeRegionIndex = i;
          stageMode = "section";
          const subProgress = resolveSubModuleProgress(stop.subModules, focalY);
          activeSubModuleIndex = subProgress.index;
          scrollSubModuleFloat = subProgress.floatPos;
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
        const subProgress = resolveSubModuleProgress(stops[lastIdx].subModules, focalY);
        activeSubModuleIndex = subProgress.index;
        scrollSubModuleFloat = subProgress.floatPos;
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
    activeSubModuleIndex,
    scrollSubModuleFloat,
  };
  notifyTransient();

  const activeRegionId =
    activeRegionIndex >= 0 && activeRegionIndex < BRAIN_REGIONS.length
      ? BRAIN_REGIONS[activeRegionIndex].id
      : null;

  const activeSubModule: SubModuleRef | null =
    stageMode === "section" && activeRegionId
      ? { regionId: activeRegionId, index: activeSubModuleIndex }
      : null;

  const shouldClearHover =
    uiSnapshot.hoveredHardware !== null && Math.abs(scrollY - lastHoverScrollY) > 4;
  if (shouldClearHover) {
    if (typeof document !== "undefined") {
      document.body.style.cursor = "";
    }
    const nextHoveredSub =
      uiSnapshot.hoveredSubModule?.source === "3d" ? null : uiSnapshot.hoveredSubModule;
    if (uiSnapshot.inspectedPart?.source === "3d") {
      commitUiSnapshot({
        stageMode,
        activeRegionId,
        activeSubModule,
        hoveredHardware: null,
        hoveredSubModule: nextHoveredSub,
        inspectedPart: null,
      });
    } else {
      commitUiSnapshot({
        stageMode,
        activeRegionId,
        activeSubModule,
        hoveredHardware: null,
        hoveredSubModule: nextHoveredSub,
      });
    }
  } else {
    commitUiSnapshot({ stageMode, activeRegionId, activeSubModule });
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
  if (hoveredHardware !== null) {
    if (typeof window !== "undefined") {
      lastHoverScrollY = window.scrollY;
    }
    wakeFrameGovernor();
    const nextHoveredSub: HoveredSubModulePayload | null = hoveredHardware.subModule
      ? {
          regionId: hoveredHardware.regionId,
          index: hoveredHardware.subModule.index,
          source: "3d",
        }
      : uiSnapshot.hoveredSubModule?.source === "3d"
        ? null
        : uiSnapshot.hoveredSubModule;
    commitUiSnapshot({
      hoveredHardware,
      hoveredSubModule: nextHoveredSub,
      inspectedPart: {
        regionId: hoveredHardware.regionId,
        partRole: hoveredHardware.callout.partRole,
        source: "3d",
      },
    });
    return;
  }

  const nextHoveredSub =
    uiSnapshot.hoveredSubModule?.source === "3d" ? null : uiSnapshot.hoveredSubModule;
  if (uiSnapshot.inspectedPart?.source === "3d") {
    commitUiSnapshot({
      hoveredHardware: null,
      hoveredSubModule: nextHoveredSub,
      inspectedPart: null,
    });
  } else {
    commitUiSnapshot({ hoveredHardware: null, hoveredSubModule: nextHoveredSub });
  }
}

export function setHoveredSubModule(hoveredSubModule: HoveredSubModulePayload | null): void {
  if (hoveredSubModule !== null) {
    wakeFrameGovernor();
  }
  commitUiSnapshot({ hoveredSubModule });
}

export function setInspectedSchematicPart(
  inspectedPart: InspectedSchematicPart | null
): void {
  wakeFrameGovernor();
  commitUiSnapshot({ inspectedPart });
}

export function setInspect3dMode(active: boolean): void {
  wakeFrameGovernor();
  commitUiSnapshot({ inspect3dActive: active });
}

export function toggleInspect3dMode(): void {
  wakeFrameGovernor();
  commitUiSnapshot({ inspect3dActive: !uiSnapshot.inspect3dActive });
}

export function triggerHardwarePulseBurst(regionId: BrainRegionId): void {
  wakeFrameGovernor();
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
let programmaticNavSettleUntil = 0;
let activeCleanupInterrupts: (() => void) | null = null;

export function isProgrammaticScrollActive(): boolean {
  return (
    activeNavRafId !== 0 ||
    (typeof performance !== "undefined" && performance.now() < programmaticNavSettleUntil)
  );
}

const INTERRUPT_KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "PageDown",
  "PageUp",
  "Home",
  "End",
  " ",
]);

function cancelActiveScrollAnimation(): void {
  if (activeNavRafId) {
    cancelAnimationFrame(activeNavRafId);
    activeNavRafId = 0;
  }
  if (activeCleanupInterrupts) {
    const cleanup = activeCleanupInterrupts;
    activeCleanupInterrupts = null;
    cleanup();
  }
}

function runScrollNavigation(
  getTargetTop: () => number | null,
  onArrive?: () => void
): void {
  if (typeof window === "undefined") return;

  const initialTargetTop = getTargetTop();
  if (initialTargetTop === null) return;

  cancelActiveScrollAnimation();
  wakeFrameGovernor();

  const reduced = getReducedMotionSnapshot();
  const startY = window.scrollY;
  if (reduced || Math.abs(initialTargetTop - startY) < 4) {
    window.scrollTo({ top: initialTargetTop, behavior: "instant" });
    onArrive?.();
    return;
  }

  const durationMs = 650;
  const startTime = performance.now();
  programmaticNavSettleUntil = startTime + 200;

  const onUserInterrupt = () => {
    cancelActiveScrollAnimation();
  };

  const onKeyDownInterrupt = (e: KeyboardEvent) => {
    if (INTERRUPT_KEYS.has(e.key)) {
      cancelActiveScrollAnimation();
    }
  };

  const cleanupInterrupts = () => {
    window.removeEventListener("wheel", onUserInterrupt);
    window.removeEventListener("touchstart", onUserInterrupt);
    window.removeEventListener("pointerdown", onUserInterrupt);
    window.removeEventListener("keydown", onKeyDownInterrupt);
  };

  activeCleanupInterrupts = cleanupInterrupts;

  window.addEventListener("wheel", onUserInterrupt, { passive: true });
  window.addEventListener("touchstart", onUserInterrupt, { passive: true });
  window.addEventListener("pointerdown", onUserInterrupt, { passive: true });
  window.addEventListener("keydown", onKeyDownInterrupt, { passive: true });

  const step = (now: number) => {
    const elapsed = now - startTime;
    const t = clamp(elapsed / durationMs, 0, 1);
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const liveTargetTop = getTargetTop() ?? initialTargetTop;
    const nextY = startY + (liveTargetTop - startY) * eased;

    programmaticNavSettleUntil = now + 200;
    window.scrollTo({ top: nextY, behavior: "instant" });

    if (t < 1) {
      activeNavRafId = requestAnimationFrame(step);
    } else {
      activeNavRafId = 0;
      if (activeCleanupInterrupts === cleanupInterrupts) {
        activeCleanupInterrupts = null;
      }
      cleanupInterrupts();
      onArrive?.();
    }
  };

  activeNavRafId = requestAnimationFrame(step);
}

export function navigateToBrainRegion(
  regionId: BrainRegionId,
  target: "transit" | "section" = "section"
): void {
  if (typeof window === "undefined") return;
  const region = BRAIN_REGION_BY_ID[regionId];
  if (!region) return;

  if (uiSnapshot.inspect3dActive) {
    commitUiSnapshot({ inspect3dActive: false });
  }

  const getTargetTop = (): number | null => {
    const el =
      target === "transit"
        ? document.querySelector<HTMLElement>(`[data-synaptic-transit="${region.stopIndex}"]`)
        : document.getElementById(region.sectionId);
    if (!el) return null;
    const offset = target === "transit" ? 56 : 72;
    return Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset);
  };

  runScrollNavigation(getTargetTop, () => {
    if (target === "section") {
      const targetHash = `#${region.sectionId}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, "", targetHash);
      }
      document.getElementById(region.sectionId)?.focus({ preventScroll: true });
    }
  });
}

export function navigateToSubModule(regionId: BrainRegionId, index: number): void {
  if (typeof window === "undefined") return;
  const region = BRAIN_REGION_BY_ID[regionId];
  if (!region) return;

  if (uiSnapshot.inspect3dActive) {
    commitUiSnapshot({ inspect3dActive: false });
  }

  const anchorId = `${regionId}:${index}`;
  const getTargetTop = (): number | null => {
    const el =
      document.querySelector<HTMLElement>(`[data-sub-module="${anchorId}"]`) ??
      document.getElementById(region.sectionId);
    if (!el) return null;
    return Math.max(0, el.getBoundingClientRect().top + window.scrollY - 72);
  };

  runScrollNavigation(getTargetTop, () => {
    const targetHash = `#${region.sectionId}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, "", targetHash);
    }
    const targetEl = document.querySelector<HTMLElement>(`[data-sub-module="${anchorId}"]`);
    if (targetEl && targetEl.tabIndex >= 0) {
      targetEl.focus({ preventScroll: true });
    } else {
      document.getElementById(region.sectionId)?.focus({ preventScroll: true });
    }
  });
}

export function navigateToDorsalCortex(): void {
  if (typeof window === "undefined") return;

  if (uiSnapshot.inspect3dActive) {
    commitUiSnapshot({ inspect3dActive: false });
  }

  runScrollNavigation(
    () => 0,
    () => {
      if (window.location.hash) {
        window.history.pushState(
          null,
          "",
          window.location.pathname + window.location.search
        );
      }
      document.getElementById("main-content")?.focus({ preventScroll: true });
    }
  );
}
