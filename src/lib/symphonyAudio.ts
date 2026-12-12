"use client";

// ── Procedural Web Audio Polyphonic Synthesizer ─────────────────────────────
// Zero external audio files. AudioContext is lazily created ONLY after the user
// explicitly toggles audio on, and immediately suspends when the tab hides.

import { SYMPHONY_PRESET_BY_ID } from "@/data/symphonies";
import type { HardwareVoiceTier, MusicalNoteStep } from "@/data/types";
import {
  getSymphonyUiSnapshot,
  registerSymphonyAudioSync,
  sampleSymphonyClock,
} from "./symphonyStore";

const VOICE_TIERS: readonly HardwareVoiceTier[] = [
  "backbone",
  "collateralA",
  "collateralB",
  "dendrite",
];

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.09;

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let schedulerId: ReturnType<typeof setInterval> | null = null;
let visibilityBound = false;
let lastKnownPresetId: string | null = null;

const nextVoiceTick: Record<HardwareVoiceTier, number> = {
  backbone: 0,
  collateralA: 0,
  collateralB: 0,
  dendrite: 0,
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function ensureAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (audioCtx) return audioCtx;

  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;

  const ctx = new Ctor();
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 3400;
  filter.Q.value = 0.65;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -16;
  compressor.knee.value = 18;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.006;
  compressor.release.value = 0.18;

  const gain = ctx.createGain();
  gain.gain.value = 0.22;

  gain.connect(filter);
  filter.connect(compressor);
  compressor.connect(ctx.destination);

  audioCtx = ctx;
  masterGain = gain;
  return ctx;
}

function resetNextVoiceTicks(currentBarPos: number): void {
  const preset = SYMPHONY_PRESET_BY_ID[getSymphonyUiSnapshot().presetId];
  for (const tier of VOICE_TIERS) {
    const subs = preset.voices[tier].subdivisionsPerBar;
    nextVoiceTick[tier] = Math.ceil(currentBarPos * subs);
  }
  lastKnownPresetId = preset.id;
}

function scheduleVoiceNote(
  ctx: AudioContext,
  dest: GainNode,
  tier: HardwareVoiceTier,
  note: MusicalNoteStep,
  whenSec: number,
  stepDurSec: number
): void {
  if (note.velocity <= 0.01 || note.midi <= 0) return;

  const freq = midiToFreq(note.midi);
  const gateDur = Math.max(0.055, Math.min(0.65, stepDurSec * note.gate));

  if (tier === "backbone") {
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, whenSec);
    sub.type = "sine";
    sub.frequency.setValueAtTime(freq * 0.5, whenSec);

    const amp = 0.26 * note.velocity;
    env.gain.setValueAtTime(0.0001, whenSec);
    env.gain.linearRampToValueAtTime(amp, whenSec + 0.007);
    env.gain.exponentialRampToValueAtTime(0.0001, whenSec + gateDur * 1.15);

    osc.connect(env);
    sub.connect(env);
    env.connect(dest);

    osc.start(whenSec);
    sub.start(whenSec);
    osc.stop(whenSec + gateDur * 1.18 + 0.02);
    sub.stop(whenSec + gateDur * 1.18 + 0.02);
    return;
  }

  if (tier === "collateralA" || tier === "collateralB") {
    const carrier = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const harmGain = ctx.createGain();
    const env = ctx.createGain();

    carrier.type = "sine";
    carrier.frequency.setValueAtTime(freq, whenSec);
    harmonic.type = "triangle";
    harmonic.frequency.setValueAtTime(freq * 2, whenSec);
    harmGain.gain.value = tier === "collateralA" ? 0.24 : 0.16;

    const amp = (tier === "collateralA" ? 0.16 : 0.13) * note.velocity;
    env.gain.setValueAtTime(0.0001, whenSec);
    env.gain.linearRampToValueAtTime(amp, whenSec + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, whenSec + gateDur);

    carrier.connect(env);
    harmonic.connect(harmGain);
    harmGain.connect(env);
    env.connect(dest);

    carrier.start(whenSec);
    harmonic.start(whenSec);
    carrier.stop(whenSec + gateDur + 0.02);
    harmonic.stop(whenSec + gateDur + 0.02);
    return;
  }

  // "dendrite" — delicate crystalline pinpoint ping
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, whenSec);

  const dur = Math.min(0.24, gateDur * 0.72);
  const amp = 0.075 * note.velocity;
  env.gain.setValueAtTime(0.0001, whenSec);
  env.gain.linearRampToValueAtTime(amp, whenSec + 0.003);
  env.gain.exponentialRampToValueAtTime(0.0001, whenSec + dur);

  osc.connect(env);
  env.connect(dest);
  osc.start(whenSec);
  osc.stop(whenSec + dur + 0.02);
}

function runLookaheadTick(): void {
  const ui = getSymphonyUiSnapshot();
  if (!ui.audioEnabled || !audioCtx || !masterGain) return;
  if (typeof document !== "undefined" && document.visibilityState === "hidden") {
    return;
  }
  if (audioCtx.state !== "running") return;

  const clock = sampleSymphonyClock();
  const preset = clock.preset;
  if (lastKnownPresetId !== preset.id) {
    resetNextVoiceTicks(clock.barPos);
  }

  const barDurationSec = (60 * preset.beatsPerBar) / Math.max(20, clock.effectiveBpm);
  const nowAudio = audioCtx.currentTime;

  for (const tier of VOICE_TIERS) {
    const spec = preset.voices[tier];
    const subs = spec.subdivisionsPerBar;
    const stepDurSec = barDurationSec / subs;
    const patLen = spec.pattern.length;

    // Resync if scheduler fell far behind (e.g., wake from sleep)
    const minValidTick = Math.floor(clock.barPos * subs) - 1;
    if (nextVoiceTick[tier] < minValidTick) {
      nextVoiceTick[tier] = Math.ceil(clock.barPos * subs);
    }

    while (true) {
      const targetBarPos = nextVoiceTick[tier] / subs;
      const offsetSec = (targetBarPos - clock.barPos) * barDurationSec;
      if (offsetSec > SCHEDULE_AHEAD_SEC) break;

      const whenSec = Math.max(nowAudio + 0.004, nowAudio + offsetSec);
      const tickIdx = nextVoiceTick[tier];
      const patIdx = ((tickIdx % patLen) + patLen) % patLen;
      const note = spec.pattern[patIdx];
      if (note) {
        scheduleVoiceNote(audioCtx, masterGain, tier, note, whenSec, stepDurSec);
      }
      nextVoiceTick[tier]++;
    }
  }
}

function bindVisibilityHandler(): void {
  if (visibilityBound || typeof document === "undefined") return;
  visibilityBound = true;
  document.addEventListener("visibilitychange", () => {
    if (!audioCtx) return;
    if (document.visibilityState === "hidden") {
      void audioCtx.suspend();
    } else if (getSymphonyUiSnapshot().audioEnabled) {
      const clock = sampleSymphonyClock();
      resetNextVoiceTicks(clock.barPos);
      void audioCtx.resume();
    }
  });
}

export function syncSymphonyAudioEngine(): void {
  const ui = getSymphonyUiSnapshot();
  if (!ui.audioEnabled) {
    if (schedulerId !== null) {
      clearInterval(schedulerId);
      schedulerId = null;
    }
    if (audioCtx && audioCtx.state === "running") {
      void audioCtx.suspend();
    }
    return;
  }

  const ctx = ensureAudioContext();
  if (!ctx) return;
  bindVisibilityHandler();

  const clock = sampleSymphonyClock();
  resetNextVoiceTicks(clock.barPos);

  if (ctx.state === "suspended") {
    void ctx.resume();
  }

  if (schedulerId === null) {
    schedulerId = setInterval(runLookaheadTick, LOOKAHEAD_MS);
  }
  runLookaheadTick();
}

export function initSymphonyAudioBridge(): () => void {
  syncSymphonyAudioEngine();
  return registerSymphonyAudioSync(syncSymphonyAudioEngine);
}

/**
 * Plays a subtle beat-quantized 3-note chord arpeggio flourish in the active
 * preset's key when the user clicks a 3D silicon chip while audio is unmuted.
 */
export function triggerQuantizedChipFlourish(regionIdx: number): void {
  const ui = getSymphonyUiSnapshot();
  if (!ui.audioEnabled || !audioCtx || !masterGain) return;
  if (audioCtx.state !== "running") return;

  const clock = sampleSymphonyClock();
  const preset = clock.preset;
  const chord = preset.flourishChordMidi;
  if (chord.length === 0) return;

  const barDurationSec = (60 * preset.beatsPerBar) / Math.max(20, clock.effectiveBpm);
  const sixteenthSec = barDurationSec / (preset.beatsPerBar * 4);
  const current16th = clock.barPos * preset.beatsPerBar * 4;
  const quantDelaySec = Math.max(0.005, (Math.ceil(current16th) - current16th) * sixteenthSec);
  const startAudio = audioCtx.currentTime + quantDelaySec;

  const arpStep = Math.min(0.085, sixteenthSec * 0.75);
  for (let i = 0; i < Math.min(3, chord.length); i++) {
    const midi = chord[(regionIdx + i) % chord.length];
    scheduleVoiceNote(
      audioCtx,
      masterGain,
      "collateralA",
      { midi, velocity: 0.72 - i * 0.1, gate: 1.1 },
      startAudio + i * arpStep,
      sixteenthSec * 2.2
    );
  }
}
