"use client";

import { useEffect, useRef, useState } from "react";
import {
  FiChevronDown,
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

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const barBackboneRef = useRef<HTMLSpanElement>(null);
  const barCollateralRef = useRef<HTMLSpanElement>(null);
  const barDendriteRef = useRef<HTMLSpanElement>(null);

  const preset = SYMPHONY_PRESET_BY_ID[presetId];
  const effectiveBpm = Math.round(preset.baseBpm * tempoMultiplier);

  // Connect Web Audio synthesizer bridge persistently while Navbar/HUD is mounted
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
    <div ref={containerRef} data-ui-surface className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="axon-signal-clock-drawer"
        aria-label={`Axon and EEG Signal Clock (${preset.shortTitle}, ${audioEnabled ? "audio on" : "muted"})`}
        className={`inline-flex items-center justify-center gap-1.5 min-h-9 min-w-9 px-2.5 rounded border font-mono text-[0.66rem] tracking-[0.12em] uppercase transition-colors duration-150 cursor-pointer ${
          audioEnabled || open
            ? `${ACCENT_BORDER[preset.accent]} ${ACCENT_BG_SOFT[preset.accent]} ${ACCENT_TEXT[preset.accent]}`
            : "border-border-subtle bg-surface-inset/70 text-fg-strong hover:border-primary"
        }`}
      >
        <span
          aria-hidden="true"
          className="flex items-end gap-0.5 h-3.5 shrink-0"
        >
          <span
            ref={barBackboneRef}
            className="w-0.5 h-3 rounded-full bg-primary origin-bottom"
          />
          <span
            ref={barCollateralRef}
            className="w-0.5 h-3 rounded-full bg-secondary origin-bottom"
          />
          <span
            ref={barDendriteRef}
            className="w-0.5 h-3 rounded-full bg-tertiary origin-bottom"
          />
        </span>
        <span className="hidden sm:inline">Signal</span>
        <FiChevronDown
          aria-hidden="true"
          className={`w-3 h-3 text-fg-muted transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <dialog
          open
          id="axon-signal-clock-drawer"
          aria-label="Axon and EEG Signal Clock"
          className="fixed top-14 right-3 left-auto sm:absolute sm:top-full sm:right-0 sm:left-auto sm:mt-2 m-0 p-0 border-0 bg-transparent z-50 w-[min(22rem,calc(100vw-1.5rem))]"
        >
          <div
            className={`chip-card ${ACCENT_CHIP_BORDER[preset.accent]} rounded-2xl p-3.5 sm:p-4 shadow-2xl text-fg max-h-[calc(100svh-5rem)] overflow-y-auto`}
          >
            <div className="pb-3 mb-3 border-b border-border-subtle space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FiMusic
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 shrink-0 ${ACCENT_TEXT[preset.accent]}`}
                  />
                  <span className="font-mono text-[0.68rem] tracking-[0.12em] uppercase text-fg-strong truncate">
                    Axon &amp; EEG Signal Clock
                  </span>
                </div>
                <p className="mt-1 text-[0.7rem] text-fg-muted leading-snug">
                  Audio-reactive 3D pulse clock — unmute to hear
                </p>
              </div>
              <span className="shrink-0 font-mono text-[0.62rem] tracking-[0.08em] text-fg-muted tabular-telemetry pt-0.5">
                {effectiveBpm} BPM
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className={`block text-xs font-semibold truncate ${ACCENT_TEXT[preset.accent]}`}>
                  {preset.shortTitle}
                </span>
                <span className="block font-mono text-[0.6rem] tracking-[0.08em] uppercase text-fg-muted">
                  {preset.meterBadge}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => cycleSymphonyPreset(1)}
                  aria-label="Next signal score"
                  title="Next score"
                  className="inline-flex items-center justify-center min-h-9 min-w-9 px-2.5 rounded-lg border border-border-subtle bg-surface-inset/60 text-fg-strong hover:border-primary hover:text-primary-fg transition-colors duration-150 cursor-pointer"
                >
                  <FiSkipForward aria-hidden="true" className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => toggleSymphonyAudio()}
                  aria-pressed={audioEnabled}
                  aria-label={audioEnabled ? "Mute signal audio" : "Unmute signal audio"}
                  title={audioEnabled ? "Mute audio" : "Unmute audio"}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-9 min-w-9 px-2.5 rounded-lg border font-mono text-[0.62rem] tracking-[0.08em] uppercase transition-colors duration-150 cursor-pointer ${
                    audioEnabled
                      ? `${ACCENT_BORDER[preset.accent]} ${ACCENT_BG_SOFT[preset.accent]} ${ACCENT_TEXT[preset.accent]}`
                      : "border-border-subtle bg-surface-inset/60 text-fg-strong hover:border-primary"
                  }`}
                >
                  {audioEnabled ? (
                    <>
                      <FiVolume2 aria-hidden="true" className="w-3.5 h-3.5" />
                      <span>On</span>
                    </>
                  ) : (
                    <>
                      <FiVolumeX aria-hidden="true" className="w-3.5 h-3.5" />
                      <span>Mute</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-3 max-h-[48svh] overflow-y-auto pr-0.5">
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
                    className="inline-flex items-center gap-1 min-h-8 px-2 py-0.5 rounded border border-border-subtle bg-surface-inset/70 font-mono text-[0.6rem] text-fg-muted hover:text-fg-strong cursor-pointer"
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
          </div>
        </dialog>
      )}
    </div>
  );
}
