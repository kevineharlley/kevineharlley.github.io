"use client";

import { useEffect, useRef, useState } from "react";
import {
  FiChevronUp,
  FiMusic,
  FiRotateCcw,
  FiSkipForward,
  FiVolume2,
  FiVolumeX,
} from "react-icons/fi";
import { SYMPHONY_PRESETS, SYMPHONY_PRESET_BY_ID } from "@/data/symphonies";
import type { SymphonyPreset } from "@/data/types";
import {
  ACCENT_BG,
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_CHIP_BORDER,
  ACCENT_GLOW_TEXT,
  ACCENT_TEXT,
} from "@/lib/accent";
import { initSymphonyAudioBridge } from "@/lib/symphonyAudio";
import {
  cycleSymphonyPreset,
  sampleSymphonyClock,
  setSymphonyPreset,
  setTempoMultiplier,
  toggleSymphonyAudio,
  useSymphonyUi,
} from "@/lib/symphonyStore";
import { useFrameGovernor, useReducedMotion } from "@/lib/themeMotionStore";

export function NeuralLocatorHud() {
  const { presetId, tempoMultiplier, audioEnabled } = useSymphonyUi();
  const reducedMotion = useReducedMotion();
  const isGovernorActive = useFrameGovernor();
  const [open, setOpen] = useState(false);

  const containerRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const barBackboneRef = useRef<HTMLSpanElement>(null);
  const barCollateralRef = useRef<HTMLSpanElement>(null);
  const barDendriteRef = useRef<HTMLSpanElement>(null);

  const preset = SYMPHONY_PRESET_BY_ID[presetId];
  const effectiveBpm = Math.round(preset.baseBpm * tempoMultiplier);

  // Connect Web Audio synthesizer bridge cleanly while HUD is mounted
  useEffect(() => {
    return initSymphonyAudioBridge();
  }, []);

  // Dismiss popover on Escape or outside click
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  // Imperative 3-voice polyrhythm LED meter animation (zero React re-renders per beat)
  useEffect(() => {
    const applyBarStyle = (el: HTMLSpanElement | null, flash: number) => {
      if (!el) return;
      const scaleY = 0.42 + flash * 0.68;
      const opacity = 0.4 + flash * 0.6;
      el.style.transform = `scaleY(${scaleY.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(3);
    };

    if (reducedMotion || !isGovernorActive) {
      applyBarStyle(barBackboneRef.current, 0.55);
      applyBarStyle(barCollateralRef.current, 0.45);
      applyBarStyle(barDendriteRef.current, 0.5);
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      const clock = sampleSymphonyClock(now);
      applyBarStyle(barBackboneRef.current, clock.voices.backbone.arrivalFlash);
      applyBarStyle(barCollateralRef.current, clock.voices.collateralA.arrivalFlash);
      applyBarStyle(barDendriteRef.current, clock.voices.dendrite.arrivalFlash);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isGovernorActive, reducedMotion]);

  const symphonies = SYMPHONY_PRESETS.filter((p) => p.category === "symphony");
  const polyrhythms = SYMPHONY_PRESETS.filter((p) => p.category === "polyrhythm");

  const renderPresetOption = (item: SymphonyPreset) => {
    const isSelected = item.id === presetId;
    return (
      <button
        key={item.id}
        type="button"
        aria-label={`${item.title} — ${item.meterBadge}`}
        onClick={() => {
          setSymphonyPreset(item.id);
        }}
        className={`w-full text-left rounded-xl px-3 py-2 border transition-colors duration-150 cursor-pointer ${
          isSelected
            ? `${ACCENT_BORDER[item.accent]} ${ACCENT_BG_SOFT[item.accent]}`
            : "border-border-subtle bg-surface-inset/50 hover:bg-surface-inset"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${ACCENT_BG[item.accent]}`}
            />
            <span
              className={`text-xs font-semibold truncate ${
                isSelected ? ACCENT_TEXT[item.accent] : "text-fg-strong"
              }`}
            >
              {item.title}
            </span>
          </div>
          <span
            className={`shrink-0 font-mono text-[0.6rem] tracking-[0.08em] uppercase px-1.5 py-0.5 rounded border ${
              isSelected
                ? `${ACCENT_BORDER[item.accent]} ${ACCENT_TEXT[item.accent]}`
                : "border-border-subtle text-fg-muted"
            }`}
          >
            {item.meterBadge}
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-[0.65rem] text-fg-muted">
          <span className="truncate">{item.subtitle}</span>
          <span className="shrink-0 font-mono tabular-telemetry">
            {item.voices.backbone.stepsPerLink}·{item.voices.collateralA.stepsPerLink}·
            {item.voices.dendrite.stepsPerLink}
          </span>
        </div>
      </button>
    );
  };

  return (
    <aside
      ref={containerRef}
      data-ui-surface
      aria-label="Symphony and Polyrhythm Controls"
      className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2 pointer-events-auto"
    >
      {open && (
        <dialog
          open
          aria-label="Select Symphony or Polyrhythm Score"
          className={`static m-0 chip-card ${ACCENT_CHIP_BORDER[preset.accent]} w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl p-3.5 sm:p-4 shadow-2xl text-fg`}
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-border-subtle">
            <div className="flex items-center gap-2">
              <FiMusic
                aria-hidden="true"
                className={`w-3.5 h-3.5 ${ACCENT_TEXT[preset.accent]}`}
              />
              <span className="font-mono text-[0.68rem] tracking-[0.14em] uppercase text-fg-strong">
                Waveguide Score
              </span>
            </div>
            <span className="font-mono text-[0.62rem] tracking-[0.08em] text-fg-muted tabular-telemetry">
              {effectiveBpm} BPM
            </span>
          </div>

          <div className="space-y-3 max-h-[54svh] overflow-y-auto pr-0.5">
            <div>
              <p className="mb-1.5 font-mono text-[0.6rem] tracking-[0.14em] uppercase text-fg-muted">
                Symphonies
              </p>
              <div className="space-y-1.5">{symphonies.map(renderPresetOption)}</div>
            </div>

            <div>
              <p className="mb-1.5 font-mono text-[0.6rem] tracking-[0.14em] uppercase text-fg-muted">
                Polyrhythms
              </p>
              <div className="space-y-1.5">{polyrhythms.map(renderPresetOption)}</div>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-border-subtle">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="symphony-tempo-slider"
                className="font-mono text-[0.62rem] tracking-[0.12em] uppercase text-fg-muted"
              >
                Tempo Scale
              </label>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[0.66rem] text-fg-strong tabular-telemetry">
                  {tempoMultiplier.toFixed(2)}× · {effectiveBpm} BPM
                </span>
                {Math.abs(tempoMultiplier - 1) > 0.01 && (
                  <button
                    type="button"
                    onClick={() => setTempoMultiplier(1)}
                    aria-label="Reset tempo to 1.0x"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-border-subtle bg-surface-inset/70 font-mono text-[0.6rem] text-fg-muted hover:text-fg-strong cursor-pointer"
                  >
                    <FiRotateCcw aria-hidden="true" className="w-2.5 h-2.5" />
                    <span>1×</span>
                  </button>
                )}
              </div>
            </div>
            <input
              id="symphony-tempo-slider"
              type="range"
              min={0.5}
              max={1.5}
              step={0.05}
              value={tempoMultiplier}
              onChange={(e) => setTempoMultiplier(Number(e.target.value))}
              className="w-full h-1.5 rounded-lg appearance-none bg-surface-inset accent-primary cursor-pointer"
            />
          </div>
        </dialog>
      )}

      {/* Compact Persistent Floating HUD Pill */}
      <div
        className={`chip-card ${ACCENT_CHIP_BORDER[preset.accent]} rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-2 shadow-xl`}
      >
        {/* 3-Voice Live Polyrhythm LED Bars (Backbone · Collateral · Chip Bus) */}
        <div
          aria-hidden="true"
          className="flex items-end gap-1 h-4 px-1"
          title="Live 3-tier polyrhythm pulse"
        >
          <span
            ref={barBackboneRef}
            className="w-1 h-3.5 rounded-full bg-primary origin-bottom"
          />
          <span
            ref={barCollateralRef}
            className="w-1 h-3.5 rounded-full bg-secondary origin-bottom"
          />
          <span
            ref={barDendriteRef}
            className="w-1 h-3.5 rounded-full bg-tertiary origin-bottom"
          />
        </div>

        {/* Score Selector Trigger */}
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={`Select symphony or polyrhythm, current: ${preset.shortTitle}`}
          className="flex items-center gap-2 min-w-0 px-1.5 py-1 rounded-lg hover:bg-surface-inset/70 transition-colors duration-150 cursor-pointer"
        >
          <span
            className={`text-xs font-semibold truncate max-w-[9.5rem] sm:max-w-[11rem] ${ACCENT_TEXT[preset.accent]} ${ACCENT_GLOW_TEXT[preset.accent]}`}
          >
            {preset.shortTitle}
          </span>
          <span
            className={`hidden sm:inline-flex font-mono text-[0.58rem] tracking-[0.08em] uppercase px-1.5 py-0.5 rounded border ${ACCENT_BORDER[preset.accent]} ${ACCENT_BG_SOFT[preset.accent]} ${ACCENT_TEXT[preset.accent]}`}
          >
            {preset.meterBadge}
          </span>
          <span className="font-mono text-[0.64rem] text-fg-muted tabular-telemetry whitespace-nowrap">
            {effectiveBpm}
          </span>
          <FiChevronUp
            aria-hidden="true"
            className={`w-3.5 h-3.5 text-fg-muted transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>

        {/* Next Score Cycle Button */}
        <button
          type="button"
          onClick={() => cycleSymphonyPreset(1)}
          aria-label="Next symphony or polyrhythm"
          title="Next score"
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border-subtle bg-surface-inset/60 text-fg-strong hover:border-primary hover:text-primary-fg transition-colors duration-150 cursor-pointer"
        >
          <FiSkipForward aria-hidden="true" className="w-3.5 h-3.5" />
        </button>

        {/* Muted-by-Default Web Audio Toggle */}
        <button
          type="button"
          onClick={() => toggleSymphonyAudio()}
          aria-pressed={audioEnabled}
          aria-label={audioEnabled ? "Mute symphony audio" : "Unmute symphony audio"}
          title={audioEnabled ? "Mute audio" : "Play synthesized notes"}
          className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors duration-150 cursor-pointer ${
            audioEnabled
              ? `${ACCENT_BORDER[preset.accent]} ${ACCENT_BG_SOFT[preset.accent]} ${ACCENT_TEXT[preset.accent]}`
              : "border-border-subtle bg-surface-inset/60 text-fg-muted hover:text-fg-strong"
          }`}
        >
          {audioEnabled ? (
            <FiVolume2 aria-hidden="true" className="w-3.5 h-3.5" />
          ) : (
            <FiVolumeX aria-hidden="true" className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </aside>
  );
}
