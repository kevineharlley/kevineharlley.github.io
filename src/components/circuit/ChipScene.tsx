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
import { damp, damp3 } from "maath/easing";
import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ErrorInfo,
  type ReactNode,
} from "react";
import { Vector3 } from "three";
import {
  getTransientDiveState,
  subscribeTransientDive,
} from "@/lib/brainDiveStore";
import { BrainSiliconStack } from "./BrainSiliconStack";
import {
  buildBrainAxonNetwork,
  sampleCameraPoseAtStop,
} from "./neurons/splinePath";
import { SiliconNeuronNetwork } from "./SiliconNeuronNetwork";
import type { BrainSceneProps } from "./types";

// ── Reduced-motion external store (React 19 hydration-safe) ────────────────

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia(REDUCED_MOTION_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

// ── Error Boundary for WebGL Unsupported / Context Crash ───────────────────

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
const VIEW_FWD = new Vector3();
const VIEW_RIGHT = new Vector3();
const VIEW_UP = new Vector3();
const WORLD_UP = new Vector3(0, 1, 0);

function NeuralSplineCameraRig({
  reducedMotion,
  isMobile,
}: {
  reducedMotion: boolean;
  isMobile: boolean;
}) {
  const { camera, size, invalidate } = useThree();
  const curves = useMemo(() => buildBrainAxonNetwork(true), []);

  const currentCamRef = useRef(new Vector3(0, 11.4, 8.0));
  const currentTargetRef = useRef(new Vector3(0, -0.15, 0.22));
  const pointerRef = useRef({ x: 0, y: 0, active: false });
  const initializedRef = useRef(false);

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
      sampleCameraPoseAtStop(
        dive.continuousStop,
        dive.readingBlend,
        aspect,
        isMobile,
        curves,
        DESIRED_CAM,
        DESIRED_TARGET
      );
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

    sampleCameraPoseAtStop(
      dive.continuousStop,
      dive.readingBlend,
      aspect,
      isMobile,
      curves,
      DESIRED_CAM,
      DESIRED_TARGET
    );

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
      const smoothTime = 0.16;
      damp3(currentCamRef.current, DESIRED_CAM, smoothTime, delta);
      damp3(currentTargetRef.current, DESIRED_TARGET, smoothTime, delta);
      void damp;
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
  const [eventSource] = useState<HTMLElement | undefined>(() =>
    typeof document !== "undefined" ? document.body : undefined
  );

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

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
      {!contextLost && (
        <WebGLErrorBoundary>
          <Canvas
            className="w-full h-full"
            frameloop={isInView && !reducedMotion ? "always" : "demand"}
            dpr={isMobile ? [1, 1.25] : [1, 1.75]}
            eventSource={eventSource}
            eventPrefix="client"
            camera={{ position: [0, 11.4, 8.0], fov: 42, near: 0.08, far: 100 }}
            gl={{
              antialias: false,
              alpha: true,
              powerPreference: "high-performance",
            }}
            onCreated={handleCreated}
          >
            <NeuralSplineCameraRig
              reducedMotion={reducedMotion}
              isMobile={isMobile}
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
