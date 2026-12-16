"use client";

// ── ChipScene: Persistent Cyber-Brain v2 + 8-Region Silicon-Neuron R3F Root ─
// Features:
//   • Continuous `56° -> 40°` dorsal Hero -> Central Fissure Dive -> 8-Region 3D Spline Rig
//   • Aspect-aware framing & automatic mobile (< 768px) DPR/geometry tiering
//   • Scroll-safe `eventSource={document.body}` raycasting (`[data-ui-surface]` yields)
//   • `prefers-reduced-motion` demand framing with clean static regional camera snaps
//   • Single-pass HDR `<Bloom mipmapBlur luminanceThreshold={1.05} />` over alpha canvas

import { Canvas, useFrame, useThree, type RootState } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { damp3 } from "maath/easing";
import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";
import { Vector3 } from "three";
import { BRAIN_REGIONS } from "@/data/profile";
import {
  getTransientDiveState,
  isProgrammaticScrollActive,
  subscribeTransientDive,
  useBrainDiveUi,
  type HoveredSubModulePayload,
} from "@/lib/brainDiveStore";
import { useFrameGovernor, useReducedMotion } from "@/lib/themeMotionStore";
import { computeHeroStageLayout } from "./brainContours";
import { BrainSiliconStack } from "./BrainSiliconStack";
import {
  buildFlightCurves,
  sampleCameraPoseAtStop,
} from "./neurons/splinePath";
import { SiliconNeuronNetwork } from "./SiliconNeuronNetwork";
import type { BrainSceneProps } from "./types";

// ── WebGL Preflight & Error Boundary for Disabled / Crashed GPU Contexts ───

type WebGLPowerTier = "high-performance" | "default" | "none";

let cachedWebGLTier: WebGLPowerTier | null = null;

function detectWebGLPowerTier(): WebGLPowerTier {
  if (cachedWebGLTier !== null) return cachedWebGLTier;
  if (
    typeof document === "undefined" ||
    typeof WebGLRenderingContext === "undefined"
  ) {
    return "none";
  }

  const probe = (attrs: WebGLContextAttributes): boolean => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const ctx =
        (canvas.getContext("webgl2", attrs) as WebGL2RenderingContext | null) ??
        (canvas.getContext("webgl", attrs) as WebGLRenderingContext | null);
      if (!ctx) return false;
      ctx.getExtension("WEBGL_lose_context")?.loseContext();
      return true;
    } catch {
      return false;
    }
  };

  if (
    probe({ alpha: true, antialias: false, powerPreference: "high-performance" })
  ) {
    cachedWebGLTier = "high-performance";
  } else if (probe({ alpha: true, antialias: false })) {
    cachedWebGLTier = "default";
  } else {
    cachedWebGLTier = "none";
  }
  return cachedWebGLTier;
}

interface WebGLErrorBoundaryProps {
  children: ReactNode;
}

interface WebGLErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<
  WebGLErrorBoundaryProps,
  WebGLErrorBoundaryState
> {
  constructor(props: WebGLErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Silent fallback: Hero's <picture> backdrop remains visible
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

// ── 9-Stop Dorsal-to-Subcortical 3D Spline Camera Rig ──────────────────────

const DESIRED_CAM = new Vector3();
const DESIRED_TARGET = new Vector3();
const TARGET_SUB_OFFSET = new Vector3();
const VIEW_FWD = new Vector3();
const VIEW_RIGHT = new Vector3();
const VIEW_UP = new Vector3();
const WORLD_UP = new Vector3(0, 1, 0);

function resolveTargetSubFocusOffset(
  continuousStop: number,
  readingBlend: number,
  scrollSubModuleFloat: number,
  hoveredSub: HoveredSubModulePayload | null,
  out: Vector3
): void {
  out.set(0, 0, 0);
  if (BRAIN_REGIONS.length === 0) return;

  const regionIdx = Math.max(
    0,
    Math.min(BRAIN_REGIONS.length - 1, Math.round(continuousStop) - 1)
  );
  const region = BRAIN_REGIONS[regionIdx];
  if (!region || region.subModules.length === 0) return;

  if (hoveredSub && hoveredSub.regionId === region.id) {
    const sub = region.subModules[hoveredSub.index];
    if (sub) {
      out.set(sub.focusOffset[0], sub.focusOffset[1], sub.focusOffset[2]);
    }
    return;
  }

  if (readingBlend > 0.05) {
    const maxIdx = region.subModules.length - 1;
    const clamped = Math.max(0, Math.min(maxIdx, scrollSubModuleFloat));
    const i0 = Math.floor(clamped);
    const i1 = Math.min(maxIdx, i0 + 1);
    const frac = clamped - i0;
    const o0 = region.subModules[i0].focusOffset;
    const o1 = region.subModules[i1].focusOffset;
    out.set(
      o0[0] + (o1[0] - o0[0]) * frac,
      o0[1] + (o1[1] - o0[1]) * frac,
      o0[2] + (o1[2] - o0[2]) * frac
    );
  }
}

function NeuralSplineCameraRig({
  reducedMotion,
  isMobile,
  isActive,
}: {
  reducedMotion: boolean;
  isMobile: boolean;
  isActive: boolean;
}) {
  const { camera, size, invalidate } = useThree();
  const curves = useMemo(() => buildFlightCurves(), []);

  useEffect(() => {
    if (isActive) {
      invalidate();
    }
  }, [invalidate, isActive]);

  const currentCamRef = useRef(new Vector3(-6.7, 12.07, 38.3));
  const currentTargetRef = useRef(new Vector3(0, -0.47, 0.31));
  const subOffsetRef = useRef(new Vector3());
  const pointerRef = useRef({ x: 0, y: 0, active: false });
  const initializedRef = useRef(false);

  const { hoveredSubModule } = useBrainDiveUi();
  const hoveredSubRef = useRef<HoveredSubModulePayload | null>(hoveredSubModule);

  useEffect(() => {
    hoveredSubRef.current = hoveredSubModule;
    invalidate();
  }, [hoveredSubModule, invalidate]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x =
        (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerRef.current.y =
        -(e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      pointerRef.current.active = true;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  useEffect(() => {
    const applyImmediate = () => {
      const dive = getTransientDiveState();
      const aspect = size.width / Math.max(1, size.height);
      resolveTargetSubFocusOffset(
        dive.continuousStop,
        dive.readingBlend,
        dive.scrollSubModuleFloat,
        hoveredSubRef.current,
        TARGET_SUB_OFFSET
      );
      if (reducedMotion) {
        subOffsetRef.current.copy(TARGET_SUB_OFFSET);
      }
      sampleCameraPoseAtStop(
        dive.continuousStop,
        dive.readingBlend,
        aspect,
        isMobile,
        curves,
        DESIRED_CAM,
        DESIRED_TARGET,
        [
          subOffsetRef.current.x,
          subOffsetRef.current.y,
          subOffsetRef.current.z,
        ],
        size.width,
        size.height
      );
      if ("isPerspectiveCamera" in camera && camera.isPerspectiveCamera) {
        const rawT = Math.max(0, Math.min(1, (dive.continuousStop - 0.08) / 0.5));
        const heroViewWeight = 1 - rawT * rawT * (3 - 2 * rawT);
        if (heroViewWeight > 0.001) {
          const layout = computeHeroStageLayout(size.width, size.height);
          camera.setViewOffset(
            size.width,
            size.height,
            -layout.dxPx * heroViewWeight,
            -layout.dyPx * heroViewWeight,
            size.width,
            size.height
          );
        } else if (camera.view?.enabled) {
          camera.clearViewOffset();
        }
      }
      if (!initializedRef.current || reducedMotion) {
        initializedRef.current = true;
        currentCamRef.current.copy(DESIRED_CAM);
        currentTargetRef.current.copy(DESIRED_TARGET);
        camera.position.copy(DESIRED_CAM);
        camera.lookAt(DESIRED_TARGET);
      }
      invalidate();
    };

    applyImmediate();
    const unsub = subscribeTransientDive(() => {
      if (reducedMotion) {
        applyImmediate();
      } else {
        invalidate();
      }
    });
    return unsub;
  }, [camera, curves, invalidate, isMobile, reducedMotion, size.height, size.width]);

  useEffect(() => {
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const dive = getTransientDiveState();
    const aspect = size.width / Math.max(1, size.height);

    resolveTargetSubFocusOffset(
      dive.continuousStop,
      dive.readingBlend,
      dive.scrollSubModuleFloat,
      hoveredSubRef.current,
      TARGET_SUB_OFFSET
    );
    if (reducedMotion) {
      subOffsetRef.current.copy(TARGET_SUB_OFFSET);
    } else {
      damp3(subOffsetRef.current, TARGET_SUB_OFFSET, 0.24, delta);
    }

    sampleCameraPoseAtStop(
      dive.continuousStop,
      dive.readingBlend,
      aspect,
      isMobile,
      curves,
      DESIRED_CAM,
      DESIRED_TARGET,
      [
        subOffsetRef.current.x,
        subOffsetRef.current.y,
        subOffsetRef.current.z,
      ],
      size.width,
      size.height
    );

    if ("isPerspectiveCamera" in camera && camera.isPerspectiveCamera) {
      const rawT = Math.max(0, Math.min(1, (dive.continuousStop - 0.08) / 0.5));
      const heroViewWeight = 1 - rawT * rawT * (3 - 2 * rawT);
      if (heroViewWeight > 0.001) {
        const layout = computeHeroStageLayout(size.width, size.height);
        camera.setViewOffset(
          size.width,
          size.height,
          -layout.dxPx * heroViewWeight,
          -layout.dyPx * heroViewWeight,
          size.width,
          size.height
        );
      } else if (camera.view?.enabled) {
        camera.clearViewOffset();
      }
    }

    // Subtle interior pointer-parallax camera shift when viewing sub-cortical neurons
    const interiorWeight = Math.max(
      0,
      Math.min(1, (dive.continuousStop - 0.55) / 0.4)
    );
    if (!reducedMotion && pointerRef.current.active && interiorWeight > 0.01) {
      VIEW_FWD.subVectors(DESIRED_TARGET, DESIRED_CAM).normalize();
      VIEW_RIGHT.crossVectors(VIEW_FWD, WORLD_UP).normalize();
      VIEW_UP.crossVectors(VIEW_RIGHT, VIEW_FWD).normalize();
      DESIRED_CAM.addScaledVector(
        VIEW_RIGHT,
        pointerRef.current.x * 0.14 * interiorWeight
      );
      DESIRED_CAM.addScaledVector(
        VIEW_UP,
        pointerRef.current.y * 0.09 * interiorWeight
      );
    }

    if (reducedMotion) {
      currentCamRef.current.copy(DESIRED_CAM);
      currentTargetRef.current.copy(DESIRED_TARGET);
    } else {
      const fastSync =
        isProgrammaticScrollActive() ||
        currentCamRef.current.distanceToSquared(DESIRED_CAM) > 81;
      const smoothTime = fastSync ? 0.042 : 0.16;
      damp3(currentCamRef.current, DESIRED_CAM, smoothTime, delta);
      damp3(currentTargetRef.current, DESIRED_TARGET, smoothTime, delta);
    }

    camera.position.copy(currentCamRef.current);
    camera.lookAt(currentTargetRef.current);
  });

  return null;
}

// ── Main Exported Scene ────────────────────────────────────────────────────

export function ChipScene({
  activeDomainId = null,
  activeRegionId = null,
  onDomainChange,
  onDomainSelect,
  onReady,
}: BrainSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cleanupContextListenersRef = useRef<(() => void) | null>(null);

  const [isInView, setIsInView] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [webglTier] = useState<WebGLPowerTier>(() => detectWebGLPowerTier());
  const [eventSource] = useState<HTMLElement | undefined>(() =>
    typeof document !== "undefined" ? document.body : undefined
  );

  const reducedMotion = useReducedMotion();
  const isGovernorActive = useFrameGovernor();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setIsInView(entry.isIntersecting);
      },
      { threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      cleanupContextListenersRef.current?.();
      cleanupContextListenersRef.current = null;
    };
  }, []);

  const handleCreated = useCallback(({ gl }: RootState) => {
    cleanupContextListenersRef.current?.();
    const canvas = gl.domElement;

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };

    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    cleanupContextListenersRef.current = () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative w-full h-full">
      {!contextLost && webglTier !== "none" && (
        <WebGLErrorBoundary>
          <Canvas
            className="w-full h-full"
            frameloop={isInView && isGovernorActive && !reducedMotion ? "always" : "demand"}
            dpr={isMobile ? [1, 1.25] : [1, 1.75]}
            eventSource={eventSource}
            eventPrefix="client"
            camera={{ position: [-6.7, 12.07, 38.3], fov: 42, near: 0.08, far: 180 }}
            gl={{
              antialias: false,
              alpha: true,
              powerPreference: webglTier,
            }}
            onCreated={handleCreated}
          >
            <NeuralSplineCameraRig
              reducedMotion={reducedMotion}
              isMobile={isMobile}
              isActive={isInView && isGovernorActive}
            />
            <BrainSiliconStack
              reducedMotion={reducedMotion}
              activeDomainId={activeDomainId}
              onDomainChange={onDomainChange}
              onDomainSelect={onDomainSelect}
              onReady={onReady}
            />
            <SiliconNeuronNetwork
              reducedMotion={reducedMotion}
              isMobile={isMobile}
              previewRegionId={activeRegionId}
            />
            <EffectComposer multisampling={isMobile ? 0 : 4}>
              <Bloom
                mipmapBlur
                luminanceThreshold={1.05}
                intensity={0.62}
              />
            </EffectComposer>
          </Canvas>
        </WebGLErrorBoundary>
      )}
    </div>
  );
}
