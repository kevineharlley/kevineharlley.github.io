"use client";

// ── EegHorizonWave: Plane-2 Midground Live EEG / Audio-Oscilloscope Beam ───
// Zero-dependency 2D `<canvas>` layer (`pointer-events-none`).
//   • Paused completely off-screen via `IntersectionObserver`
//   • Renders a single crisp static frame under `prefers-reduced-motion: reduce`
//   • Dynamically morphs waveform harmonics & theme accent colors per `activeDomainId`,
//     `scrollVelocity`, and `[data-theme="light"]` contrast.

import { useEffect, useRef } from "react";
import { subscribeTransientDive } from "@/lib/brainDiveStore";
import { sampleSymphonyClock } from "@/lib/symphonyStore";
import {
  getFrameGovernorSnapshot,
  getThemePaletteSnapshot,
  subscribeFrameGovernor,
  subscribeThemePalette,
  useReducedMotion,
} from "@/lib/themeMotionStore";
import type { BrainDomainId, BrainRegionId, ResolvedThemePalette } from "./types";

type ActiveWaveId = BrainDomainId | BrainRegionId | null;

interface EegHorizonWaveProps {
  activeDomainId: ActiveWaveId;
  scrollVelocity?: number;
}

/** Synthesizes domain-characteristic normalized vertical displacement in [-1, +1]. */
function sampleDomainWave(
  domain: ActiveWaveId,
  uCentered: number,
  phase: number
): { primary: number; secondary: number } {
  const x = uCentered * Math.PI;

  switch (domain) {
    case "frontal": {
      // Digital Logic Clock Square-Harmonics (4.2 GHz Fourier odd harmonics)
      const w = x * 7.0 - phase * 3.4;
      const sq =
        Math.sin(w) +
        Math.sin(3 * w) / 3 +
        Math.sin(5 * w) / 5 +
        Math.sin(7 * w) / 7;
      const sub = Math.sin(x * 14.0 + phase * 2.1) * 0.45;
      return { primary: sq * 0.85, secondary: sub };
    }
    case "parietal": {
      // Multiplexed UCIe / Cloud Packet Burst Envelope
      const carrier = Math.sin(x * 18.0 - phase * 4.2);
      const packetEnv = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos(x * 3.5 - phase * 1.6), 2);
      const mux = Math.cos(x * 10.5 + phase * 2.6) * 0.6;
      return { primary: carrier * packetEnv, secondary: mux * packetEnv };
    }
    case "temporal": {
      // Physiological EEG Alpha-Beta Rhythm + Periodic Action-Potential Spike Complex
      const alpha = Math.sin(x * 8.5 - phase * 2.4) * 0.42;
      const beta = Math.sin(x * 21.0 - phase * 4.6) * 0.24;
      const spikeCell = (((uCentered * 3.2 - phase * 0.45) % 1) + 1) % 1;
      const qrsSpike =
        Math.exp(-Math.pow((spikeCell - 0.5) / 0.045, 2)) * 1.15 -
        Math.exp(-Math.pow((spikeCell - 0.57) / 0.035, 2)) * 0.55;
      return { primary: alpha + beta + qrsSpike, secondary: alpha * 1.1 - beta };
    }
    case "occipital": {
      // Smooth 3-Voice Harmonic 3D Sine Chord (1 : 1.5 : 2.0)
      const c1 = Math.sin(x * 6.0 - phase * 2.0) * 0.52;
      const c2 = Math.sin(x * 9.0 + phase * 1.5) * 0.34;
      const c3 = Math.cos(x * 12.0 - phase * 2.8) * 0.24;
      return { primary: c1 + c2 + c3, secondary: c1 - c2 * 0.8 };
    }
    case "hippocampus": {
      // Hippocampal Theta Rhythm + High-Frequency Sharp-Wave Memory Ripple
      const theta = Math.sin(x * 5.0 - phase * 1.9) * 0.48;
      const rippleEnv = Math.exp(-Math.pow((Math.sin(x * 1.8 - phase * 0.7)), 2) * 10.0);
      const ripple = Math.sin(x * 32.0 - phase * 7.5) * 0.65 * rippleEnv;
      return { primary: theta + ripple, secondary: theta * 0.9 - ripple * 0.45 };
    }
    case "cerebellum": {
      // Precision Zero-Skew H-Tree Synchronous Clock Pulse Train
      const clk = Math.tanh(Math.sin(x * 12.0 - phase * 3.6) * 4.0) * 0.65;
      const feedback = Math.sin(x * 6.0 + phase * 2.4) * 0.35;
      return { primary: clk, secondary: feedback };
    }
    case "brainstem": {
      // 1.6T Coherent PAM4 Multi-Level Optical Carrier
      const base = Math.sin(x * 14.0 - phase * 4.8);
      const pam4 = Math.round(base * 2.0) / 2.4;
      const envelope = 0.5 + 0.5 * Math.cos(x * 2.5 - phase * 1.4);
      return { primary: pam4 * envelope, secondary: base * 0.55 };
    }
    case "hub":
    case "thalamus": {
      // Full-Spectrum Thalamus Standing-Wave Resonance peaking at Center Core
      const standing = Math.cos(x * 15.0) * Math.cos(phase * 3.8) * 0.72;
      const traveling = Math.sin(Math.abs(x) * 22.0 - phase * 5.0) * 0.52;
      return { primary: standing + traveling, secondary: -standing * 0.75 + traveling * 0.5 };
    }
    default: {
      // Default Balanced Cortical Horizon Wave
      const primary =
        Math.sin(x * 8.0 - phase * 2.3) * 0.52 +
        Math.sin(x * 19.0 + phase * 3.1) * 0.28;
      const secondary =
        Math.cos(x * 10.5 + phase * 1.9) * 0.44 +
        Math.sin(x * 24.0 - phase * 2.7) * 0.18;
      return { primary, secondary };
    }
  }
}

function resolveWaveAccents(
  domain: ActiveWaveId,
  palette: ResolvedThemePalette
): { main: string; harmonic: string; core: string } {
  switch (domain) {
    case "frontal":
    case "occipital":
    case "cerebellum":
      return { main: palette.secondary, harmonic: palette.quaternary, core: palette.primary };
    case "parietal":
    case "hippocampus":
      return { main: palette.tertiary, harmonic: palette.quaternary, core: palette.primary };
    case "temporal":
    case "brainstem":
    case "hub":
    case "thalamus":
      return { main: palette.primary, harmonic: palette.quaternary, core: palette.secondary };
    default:
      return { main: palette.primary, harmonic: palette.quaternary, core: palette.secondary };
  }
}

export function EegHorizonWave({
  activeDomainId,
  scrollVelocity = 0,
}: EegHorizonWaveProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const domainRef = useRef<ActiveWaveId>(activeDomainId);
  const velocityRef = useRef(scrollVelocity);
  const paletteRef = useRef<ResolvedThemePalette>(getThemePaletteSnapshot());
  const isInViewRef = useRef(true);
  const isGovernorActiveRef = useRef(getFrameGovernorSnapshot());
  const wavePointsRef = useRef<Float32Array>(new Float32Array(261 * 3));
  const drawStaticFrameRef = useRef<(() => void) | null>(null);

  const reducedMotion = useReducedMotion();

  useEffect(() => {
    domainRef.current = activeDomainId;
    velocityRef.current = scrollVelocity;
    if (reducedMotion || !isGovernorActiveRef.current) {
      drawStaticFrameRef.current?.();
    }
  }, [activeDomainId, reducedMotion, scrollVelocity]);

  useEffect(() => {
    return subscribeTransientDive((dive) => {
      velocityRef.current = dive.scrollVelocity;
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 1;
    let height = 1;
    let dpr = 1;
    let rafId = 0;
    let smoothedVel = 0;
    const startTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    const renderFrame = (timeSeconds: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const palette = paletteRef.current;
      const domain = domainRef.current;
      const colors = resolveWaveAccents(domain, palette);
      const isLight = palette.isLight;
      const clock = sampleSymphonyClock();
      const [h1, h2, h3] = clock.preset.eegHarmonics;

      smoothedVel += (Math.min(2.5, Math.abs(velocityRef.current)) - smoothedVel) * 0.12;
      const velGain = 1 + smoothedVel * 0.45 + (reducedMotion ? 0 : clock.downbeatEnvelope * 0.16);

      const midY = height * 0.5;
      const baseAmp = Math.min(height * 0.085, width * 0.036) * velGain * (domain ? 1.18 : 1.0);

      // 1. Equatorial horizon reference hairline
      const lineGrad = ctx.createLinearGradient(0, midY, width, midY);
      lineGrad.addColorStop(0, "transparent");
      lineGrad.addColorStop(0.15, colors.harmonic);
      lineGrad.addColorStop(0.5, colors.core);
      lineGrad.addColorStop(0.85, colors.harmonic);
      lineGrad.addColorStop(1, "transparent");

      ctx.save();
      ctx.globalAlpha = isLight ? 0.24 : 0.18;
      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.stroke();
      ctx.restore();

      const steps = Math.min(260, Math.max(120, Math.round(width / 5)));
      const pointCount = steps + 1;
      if (wavePointsRef.current.length < pointCount * 3) {
        wavePointsRef.current = new Float32Array(pointCount * 3);
      }
      const wavePoints = wavePointsRef.current;

      // Single-pass precomputed wave points array (x, secondaryY, primaryY)
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * width;
        const centered = (u - 0.5) * 2; // -1 .. +1
        const sinPi = Math.sin(u * Math.PI);
        const secBell = 0.24 + 0.76 * Math.exp(-centered * centered * 3.8);
        const primBell = 0.22 + 0.78 * Math.exp(-centered * centered * 3.4);
        const coreBurst = 1 + 0.35 * Math.exp(-centered * centered * 42.0);
        const { primary, secondary } = sampleDomainWave(domain, centered, timeSeconds);
        const symPhase = clock.barPos * Math.PI * 2;
        const polyHarmonic =
          Math.sin(centered * Math.PI * h1 - symPhase) * 0.12 +
          Math.sin(centered * Math.PI * h2 + symPhase * 0.5) * 0.08 +
          Math.cos(centered * Math.PI * h3 - symPhase) * 0.06;

        const base = i * 3;
        wavePoints[base] = x;
        wavePoints[base + 1] =
          midY + (secondary * 0.84 + polyHarmonic) * baseAmp * 0.78 * sinPi * secBell;
        wavePoints[base + 2] =
          midY + primary * baseAmp * Math.pow(sinPi, 0.75) * primBell * coreBurst;
      }

      // 2. Secondary harmonic trace
      ctx.save();
      ctx.globalAlpha = isLight ? 0.48 : 0.45;
      ctx.strokeStyle = colors.harmonic;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const base = i * 3;
        if (i === 0) ctx.moveTo(wavePoints[base], wavePoints[base + 1]);
        else ctx.lineTo(wavePoints[base], wavePoints[base + 1]);
      }
      ctx.stroke();
      ctx.restore();

      // 3. Primary EEG oscilloscope carrier beam via dual-stroke glow pass
      const mainGrad = ctx.createLinearGradient(0, midY, width, midY);
      mainGrad.addColorStop(0, "transparent");
      mainGrad.addColorStop(0.12, colors.main);
      mainGrad.addColorStop(0.46, isLight ? colors.core : "#ffffff");
      mainGrad.addColorStop(0.54, colors.core);
      mainGrad.addColorStop(0.88, colors.main);
      mainGrad.addColorStop(1, "transparent");

      const primaryPath = new Path2D();
      for (let i = 0; i <= steps; i++) {
        const base = i * 3;
        if (i === 0) primaryPath.moveTo(wavePoints[base], wavePoints[base + 2]);
        else primaryPath.lineTo(wavePoints[base], wavePoints[base + 2]);
      }

      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = mainGrad;
      // Wide soft outer bloom stroke
      ctx.globalAlpha = isLight ? 0.16 : 0.24;
      ctx.lineWidth = isLight ? 5.5 : 8.5;
      ctx.stroke(primaryPath);
      // Crisp inner core stroke
      ctx.globalAlpha = isLight ? 0.88 : 0.94;
      ctx.lineWidth = isLight ? 2.1 : 2.25;
      ctx.stroke(primaryPath);
      ctx.restore();

      // 4. Temporal Entry/Exit Flares (x ≈ 26% & 74%) + Central Thalamus Core Burst (x = 50%)
      const drawNodeFlare = (fx: number, radius: number, hex: string, alpha: number) => {
        const g = ctx.createRadialGradient(fx, midY, 0, fx, midY, radius);
        g.addColorStop(0, isLight ? hex : "#ffffff");
        g.addColorStop(0.32, hex);
        g.addColorStop(1, "transparent");
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, midY, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      const brainHalfSpanPx = Math.min(width * 0.25, height * 0.34);
      drawNodeFlare(width * 0.5 - brainHalfSpanPx, 16, colors.main, isLight ? 0.32 : 0.46);
      drawNodeFlare(width * 0.5 + brainHalfSpanPx, 16, colors.main, isLight ? 0.32 : 0.46);
      drawNodeFlare(width * 0.5, 28, colors.core, isLight ? 0.34 : 0.52);
    };

    drawStaticFrameRef.current = () => renderFrame(1.4);

    const tick = (now: number) => {
      if (!isInViewRef.current || !isGovernorActiveRef.current || reducedMotion) {
        rafId = 0;
        return;
      }
      renderFrame((now - startTime) * 0.001);
      rafId = requestAnimationFrame(tick);
    };

    const startLoopIfEligible = () => {
      if (reducedMotion) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        renderFrame(1.4);
        return;
      }
      if (isInViewRef.current && isGovernorActiveRef.current && !rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    resize();
    paletteRef.current = getThemePaletteSnapshot();
    isGovernorActiveRef.current = getFrameGovernorSnapshot();
    startLoopIfEligible();

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (reducedMotion || !isInViewRef.current || !isGovernorActiveRef.current) {
        renderFrame(1.4);
      }
    });
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isInViewRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          startLoopIfEligible();
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(canvas);

    const unsubTheme = subscribeThemePalette(() => {
      paletteRef.current = getThemePaletteSnapshot();
      if (reducedMotion || !isInViewRef.current || !isGovernorActiveRef.current) {
        renderFrame(1.4);
      }
    });

    const unsubGovernor = subscribeFrameGovernor(() => {
      const active = getFrameGovernorSnapshot();
      isGovernorActiveRef.current = active;
      if (active) {
        startLoopIfEligible();
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    });

    return () => {
      drawStaticFrameRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      unsubTheme();
      unsubGovernor();
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none block w-full h-full"
    />
  );
}
