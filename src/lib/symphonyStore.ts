"use client";

import { useSyncExternalStore } from "react";
import {
  DEFAULT_SYMPHONY_ID,
  SYMPHONY_PRESETS,
  SYMPHONY_PRESET_BY_ID,
} from "@/data/symphonies";
import type {
  HardwareVoiceTier,
  MusicalNoteStep,
  SymphonyPreset,
  SymphonyPresetId,
} from "@/data/types";
import { setGovernorAudioHold, wakeFrameGovernor } from "./themeMotionStore";

export interface SymphonyUiSnapshot {
  presetId: SymphonyPresetId;
  tempoMultiplier: number;
  audioEnabled: boolean;
}

export interface EvaluatedVoiceClock {
  stepsPerLink: number;
  subdivisionsPerBar: number;
  tickInt: number;
  tickFrac: number;
  glideT: number;
  arrivalFlash: number;
  pattern: readonly MusicalNoteStep[];
  currentNote: MusicalNoteStep;
}

export interface SymphonyClockFrame {
  preset: SymphonyPreset;
  effectiveBpm: number;
  barPos: number;
  barBeatFrac: number;
  downbeatEnvelope: number;
  voices: Record<HardwareVoiceTier, EvaluatedVoiceClock>;
}

const SERVER_UI_SNAPSHOT: SymphonyUiSnapshot = {
  presetId: DEFAULT_SYMPHONY_ID,
  tempoMultiplier: 1.0,
  audioEnabled: false,
};

let uiSnapshot: SymphonyUiSnapshot = { ...SERVER_UI_SNAPSHOT };
const uiListeners = new Set<() => void>();
let audioSyncHook: (() => void) | null = null;

// Phase-continuous bar accumulator so live tempo & preset switches never jump
let barPos = 0;
let lastSampleMs = -1;

const REST_FALLBACK: MusicalNoteStep = { velocity: 0, midi: 0, gate: 0.4 };

function makeEmptyVoice(): EvaluatedVoiceClock {
  return {
    stepsPerLink: 4,
    subdivisionsPerBar: 4,
    tickInt: 0,
    tickFrac: 0,
    glideT: 0,
    arrivalFlash: 0,
    pattern: [REST_FALLBACK],
    currentNote: REST_FALLBACK,
  };
}

const clockFrame: SymphonyClockFrame = {
  preset: SYMPHONY_PRESET_BY_ID[DEFAULT_SYMPHONY_ID],
  effectiveBpm: SYMPHONY_PRESET_BY_ID[DEFAULT_SYMPHONY_ID].baseBpm,
  barPos: 0,
  barBeatFrac: 0,
  downbeatEnvelope: 1,
  voices: {
    backbone: makeEmptyVoice(),
    collateralA: makeEmptyVoice(),
    collateralB: makeEmptyVoice(),
    dendrite: makeEmptyVoice(),
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function rhythmicImpulseGlide(tickFrac: number): number {
  const t = clamp(tickFrac, 0, 1);
  const launch = 1 - Math.pow(1 - Math.min(1, t / 0.72), 3);
  return launch * 0.94 + t * 0.06;
}

function evaluateVoiceInto(
  out: EvaluatedVoiceClock,
  preset: SymphonyPreset,
  tier: HardwareVoiceTier,
  currentBarPos: number
): void {
  const spec = preset.voices[tier];
  const rawTick = currentBarPos * spec.subdivisionsPerBar;
  const tickInt = Math.floor(rawTick);
  const tickFrac = rawTick - tickInt;
  const len = spec.pattern.length;
  const patIdx = ((tickInt % len) + len) % len;
  const currentNote = spec.pattern[patIdx] ?? REST_FALLBACK;

  // Ring flashes crisply as the soliton settles into the next step-ring (~0.66) and on beat onset
  const glideArrival = Math.exp(-Math.pow((tickFrac - 0.66) / 0.16, 2));
  const onsetFlash = Math.exp(-tickFrac * 9.0) * 0.55;
  const noteWeight = currentNote.velocity > 0.01 ? 0.45 + 0.55 * currentNote.velocity : 0.14;

  out.stepsPerLink = spec.stepsPerLink;
  out.subdivisionsPerBar = spec.subdivisionsPerBar;
  out.tickInt = tickInt;
  out.tickFrac = tickFrac;
  out.glideT = rhythmicImpulseGlide(tickFrac);
  out.arrivalFlash = Math.min(1, (glideArrival + onsetFlash) * noteWeight);
  out.pattern = spec.pattern;
  out.currentNote = currentNote;
}

export function sampleSymphonyClock(nowMs?: number): SymphonyClockFrame {
  const tMs =
    nowMs ?? (typeof performance !== "undefined" ? performance.now() : 0);
  const preset = SYMPHONY_PRESET_BY_ID[uiSnapshot.presetId];
  const effectiveBpm = preset.baseBpm * uiSnapshot.tempoMultiplier;

  if (lastSampleMs < 0) {
    lastSampleMs = tMs;
  } else if (tMs > lastSampleMs + 0.2) {
    const dtSec = clamp((tMs - lastSampleMs) * 0.001, 0, 0.1);
    barPos += (dtSec * effectiveBpm) / (60 * preset.beatsPerBar);
    lastSampleMs = tMs;
  }

  clockFrame.preset = preset;
  clockFrame.effectiveBpm = effectiveBpm;
  clockFrame.barPos = barPos;

  const beatPos = barPos * preset.beatsPerBar;
  clockFrame.barBeatFrac = beatPos - Math.floor(beatPos);
  const barFrac = barPos - Math.floor(barPos);
  clockFrame.downbeatEnvelope = Math.exp(-barFrac * preset.beatsPerBar * 3.2);

  evaluateVoiceInto(clockFrame.voices.backbone, preset, "backbone", barPos);
  evaluateVoiceInto(clockFrame.voices.collateralA, preset, "collateralA", barPos);
  evaluateVoiceInto(clockFrame.voices.collateralB, preset, "collateralB", barPos);
  evaluateVoiceInto(clockFrame.voices.dendrite, preset, "dendrite", barPos);

  return clockFrame;
}

function commitUiSnapshot(partial: Partial<SymphonyUiSnapshot>): void {
  const next: SymphonyUiSnapshot = {
    presetId: partial.presetId !== undefined ? partial.presetId : uiSnapshot.presetId,
    tempoMultiplier:
      partial.tempoMultiplier !== undefined
        ? Math.round(clamp(partial.tempoMultiplier, 0.5, 1.5) * 100) / 100
        : uiSnapshot.tempoMultiplier,
    audioEnabled:
      partial.audioEnabled !== undefined
        ? partial.audioEnabled
        : uiSnapshot.audioEnabled,
  };

  if (
    next.presetId === uiSnapshot.presetId &&
    next.tempoMultiplier === uiSnapshot.tempoMultiplier &&
    next.audioEnabled === uiSnapshot.audioEnabled
  ) {
    return;
  }

  uiSnapshot = next;
  setGovernorAudioHold(uiSnapshot.audioEnabled);
  for (const listener of uiListeners) {
    listener();
  }
  audioSyncHook?.();
}

export function registerSymphonyAudioSync(hook: () => void): () => void {
  audioSyncHook = hook;
  return () => {
    if (audioSyncHook === hook) {
      audioSyncHook = null;
    }
  };
}

export function subscribeSymphonyUi(listener: () => void): () => void {
  uiListeners.add(listener);
  return () => {
    uiListeners.delete(listener);
  };
}

export function getSymphonyUiSnapshot(): SymphonyUiSnapshot {
  return uiSnapshot;
}

function getSymphonyUiServerSnapshot(): SymphonyUiSnapshot {
  return SERVER_UI_SNAPSHOT;
}

export function useSymphonyUi(): SymphonyUiSnapshot {
  return useSyncExternalStore(
    subscribeSymphonyUi,
    getSymphonyUiSnapshot,
    getSymphonyUiServerSnapshot
  );
}

export function setSymphonyPreset(presetId: SymphonyPresetId): void {
  wakeFrameGovernor();
  // Quantize bar phase cleanly to next bar boundary feel without jarring backward jumps
  commitUiSnapshot({ presetId });
}

export function cycleSymphonyPreset(step: 1 | -1 = 1): void {
  wakeFrameGovernor();
  const idx = SYMPHONY_PRESETS.findIndex((p) => p.id === uiSnapshot.presetId);
  const currentIdx = idx >= 0 ? idx : 0;
  const nextIdx =
    (currentIdx + step + SYMPHONY_PRESETS.length) % SYMPHONY_PRESETS.length;
  commitUiSnapshot({ presetId: SYMPHONY_PRESETS[nextIdx].id });
}

export function setTempoMultiplier(mult: number): void {
  wakeFrameGovernor();
  commitUiSnapshot({ tempoMultiplier: mult });
}

export function setSymphonyAudioEnabled(enabled: boolean): void {
  wakeFrameGovernor();
  commitUiSnapshot({ audioEnabled: enabled });
}

export function toggleSymphonyAudio(): void {
  setSymphonyAudioEnabled(!uiSnapshot.audioEnabled);
}
