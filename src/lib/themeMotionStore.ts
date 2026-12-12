"use client";

import { useSyncExternalStore } from "react";
import { readThemePaletteFromCSS } from "@/components/circuit/brainShaders";
import type { ResolvedThemePalette } from "@/components/circuit/types";

const DARK_DEFAULTS: ResolvedThemePalette = {
  primary: "#d97706",
  secondary: "#6b21a8",
  tertiary: "#15803d",
  quaternary: "#8a99ad",
  quinary: "#b46914",
  voidColor: "#030408",
  surfaceColor: "#090b12",
  boardColor: "#1b0b2e",
  isLight: false,
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const IDLE_TIMEOUT_MS = 12_000;
const POINTER_THROTTLE_MS = 400;

// ── Shared Theme Palette Store (Single Document MutationObserver) ───────────

let currentPalette: ResolvedThemePalette = DARK_DEFAULTS;
let paletteReadOnce = false;
let themeObserver: MutationObserver | null = null;
const themeListeners = new Set<() => void>();

function palettesEqual(a: ResolvedThemePalette, b: ResolvedThemePalette): boolean {
  return (
    a.primary === b.primary &&
    a.secondary === b.secondary &&
    a.tertiary === b.tertiary &&
    a.quaternary === b.quaternary &&
    a.quinary === b.quinary &&
    a.voidColor === b.voidColor &&
    a.surfaceColor === b.surfaceColor &&
    a.boardColor === b.boardColor &&
    a.isLight === b.isLight
  );
}

function refreshThemePalette(): boolean {
  if (typeof window === "undefined") return false;
  const next = readThemePaletteFromCSS();
  paletteReadOnce = true;
  if (palettesEqual(currentPalette, next)) {
    return false;
  }
  currentPalette = next;
  return true;
}

export function getThemePaletteSnapshot(): ResolvedThemePalette {
  if (typeof window === "undefined") return DARK_DEFAULTS;
  if (!paletteReadOnce || !themeObserver) {
    refreshThemePalette();
  }
  return currentPalette;
}

function getThemePaletteServerSnapshot(): ResolvedThemePalette {
  return DARK_DEFAULTS;
}

export function subscribeThemePalette(listener: () => void): () => void {
  themeListeners.add(listener);
  if (typeof document !== "undefined" && !themeObserver) {
    refreshThemePalette();
    themeObserver = new MutationObserver(() => {
      const changed = refreshThemePalette();
      wakeFrameGovernor();
      if (changed) {
        for (const l of themeListeners) l();
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class", "style"],
    });
  }
  return () => {
    themeListeners.delete(listener);
    if (themeListeners.size === 0 && themeObserver) {
      themeObserver.disconnect();
      themeObserver = null;
    }
  };
}

export function useThemePalette(): ResolvedThemePalette {
  return useSyncExternalStore(
    subscribeThemePalette,
    getThemePaletteSnapshot,
    getThemePaletteServerSnapshot
  );
}

// ── Shared Reduced-Motion Store (Single matchMedia Listener) ───────────────

let reducedMotionMql: MediaQueryList | null = null;
let reducedMotionValue = false;
let reducedMotionAttached = false;
const reducedMotionListeners = new Set<() => void>();

function syncReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  if (!reducedMotionMql) {
    reducedMotionMql = window.matchMedia(REDUCED_MOTION_QUERY);
  }
  reducedMotionValue = reducedMotionMql.matches;
  return reducedMotionValue;
}

function handleReducedMotionChange(e: MediaQueryListEvent): void {
  if (e.matches === reducedMotionValue) return;
  reducedMotionValue = e.matches;
  for (const l of reducedMotionListeners) l();
}

export function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  if (!reducedMotionAttached) {
    return syncReducedMotion();
  }
  return reducedMotionValue;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

export function subscribeReducedMotion(listener: () => void): () => void {
  reducedMotionListeners.add(listener);
  if (
    typeof window !== "undefined" &&
    !reducedMotionAttached &&
    typeof window.matchMedia === "function"
  ) {
    syncReducedMotion();
    reducedMotionMql?.addEventListener("change", handleReducedMotionChange);
    reducedMotionAttached = true;
  }
  return () => {
    reducedMotionListeners.delete(listener);
    if (reducedMotionListeners.size === 0 && reducedMotionAttached) {
      reducedMotionMql?.removeEventListener("change", handleReducedMotionChange);
      reducedMotionAttached = false;
    }
  };
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );
}

// ── Adaptive Frame-Budget Governor (Page Visibility + 12s Idle Gate) ───────

let isPageVisible = true;
let isIdle = false;
let audioGovernorHold = false;
let governorAttached = false;
let idleTimerId: ReturnType<typeof setTimeout> | null = null;
let lastPointerResetAt = 0;
const governorListeners = new Set<() => void>();

function notifyGovernor(): void {
  for (const l of governorListeners) l();
}

function clearIdleTimer(): void {
  if (idleTimerId !== null) {
    clearTimeout(idleTimerId);
    idleTimerId = null;
  }
}

function scheduleIdleTimer(): void {
  clearIdleTimer();
  if (!governorAttached || !isPageVisible || audioGovernorHold) return;
  idleTimerId = setTimeout(() => {
    idleTimerId = null;
    if (isIdle || audioGovernorHold) return;
    isIdle = true;
    if (isPageVisible) {
      notifyGovernor();
    }
  }, IDLE_TIMEOUT_MS);
}

export function setGovernorAudioHold(hold: boolean): void {
  if (audioGovernorHold === hold) return;
  audioGovernorHold = hold;
  if (hold) {
    clearIdleTimer();
    const wasActive = isPageVisible && !isIdle;
    isIdle = false;
    if (!wasActive && isPageVisible) {
      notifyGovernor();
    }
  } else if (governorAttached && isPageVisible && !isIdle) {
    scheduleIdleTimer();
  }
}

function onUserActivity(): void {
  const wasActive = isPageVisible && !isIdle;
  isIdle = false;
  scheduleIdleTimer();
  if (!wasActive && isPageVisible) {
    notifyGovernor();
  }
}

function onPointerActivity(): void {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (now - lastPointerResetAt < POINTER_THROTTLE_MS) return;
  lastPointerResetAt = now;
  onUserActivity();
}

function onVisibilityChange(): void {
  const nextVisible = document.visibilityState !== "hidden";
  if (nextVisible === isPageVisible) return;
  const prevActive = isPageVisible && !isIdle;
  isPageVisible = nextVisible;
  if (!nextVisible) {
    clearIdleTimer();
  } else {
    isIdle = false;
    scheduleIdleTimer();
  }
  const nextActive = isPageVisible && !isIdle;
  if (nextActive !== prevActive) {
    notifyGovernor();
  }
}

export function wakeFrameGovernor(): void {
  if (typeof document === "undefined") return;
  const prevVisible = governorAttached
    ? isPageVisible
    : document.visibilityState !== "hidden";
  const prevActive = prevVisible && !isIdle;

  isPageVisible = document.visibilityState !== "hidden";
  isIdle = false;
  lastPointerResetAt =
    typeof performance !== "undefined" ? performance.now() : Date.now();
  if (governorAttached && isPageVisible) {
    scheduleIdleTimer();
  }
  const nextActive = isPageVisible && !isIdle;
  if (nextActive !== prevActive) {
    notifyGovernor();
  }
}

export function getFrameGovernorSnapshot(): boolean {
  if (typeof document === "undefined") return true;
  if (!governorAttached) {
    return document.visibilityState !== "hidden" && !isIdle;
  }
  return isPageVisible && !isIdle;
}

function getFrameGovernorServerSnapshot(): boolean {
  return true;
}

export function subscribeFrameGovernor(listener: () => void): () => void {
  governorListeners.add(listener);
  if (typeof document !== "undefined" && typeof window !== "undefined" && !governorAttached) {
    isPageVisible = document.visibilityState !== "hidden";
    governorAttached = true;

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("scroll", onUserActivity, { passive: true });
    window.addEventListener("pointermove", onPointerActivity, { passive: true });
    window.addEventListener("pointerdown", onUserActivity, { passive: true });
    window.addEventListener("keydown", onUserActivity, { passive: true });
    window.addEventListener("touchstart", onUserActivity, { passive: true });
    window.addEventListener("focusin", onUserActivity, { passive: true });
    window.addEventListener("wheel", onUserActivity, { passive: true });

    if (isPageVisible && !isIdle) {
      scheduleIdleTimer();
    }
  }

  return () => {
    governorListeners.delete(listener);
    if (governorListeners.size === 0 && governorAttached) {
      clearIdleTimer();
      governorAttached = false;
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("scroll", onUserActivity);
        window.removeEventListener("pointermove", onPointerActivity);
        window.removeEventListener("pointerdown", onUserActivity);
        window.removeEventListener("keydown", onUserActivity);
        window.removeEventListener("touchstart", onUserActivity);
        window.removeEventListener("focusin", onUserActivity);
        window.removeEventListener("wheel", onUserActivity);
      }
    }
  };
}

export function useFrameGovernor(): boolean {
  return useSyncExternalStore(
    subscribeFrameGovernor,
    getFrameGovernorSnapshot,
    getFrameGovernorServerSnapshot
  );
}
