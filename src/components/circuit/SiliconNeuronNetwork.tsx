"use client";

// ── SiliconNeuronNetwork: Scroll-Horizon Progressive Hardware-Neuron Streamer ─
// Named `three` imports only. Zero dynamic PointLights; 100% React 19 Compiler
// safe. Loads ZERO interior stop chunks or neuron textures at scrollY = 0, then
// dynamically imports stop01..stop08 + lazy WebP die-shot maps as scroll approaches.
// Drives multi-core optical conduits, machined step-rings, photon solitons, and
// chip fiber ribbons directly from the phase-continuous Symphony & Polyrhythm clock.

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { damp } from "maath/easing";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AdditiveBlending,
  BoxGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearSRGBColorSpace,
  Matrix4,
  MeshBasicMaterial,
  NormalBlending,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  TextureLoader,
  Vector3,
} from "three";
import { BRAIN_REGION_BY_ID, BRAIN_REGIONS } from "@/data/profile";
import { SYMPHONY_PRESET_BY_ID } from "@/data/symphonies";
import type {
  BrainRegionId,
  NeuralPartRole,
  NeuronTextureFamily,
} from "@/data/types";
import {
  getTransientDiveState,
  navigateToSubModule,
  setHoveredHardwareCallout,
  subscribeTransientDive,
  triggerHardwarePulseBurst,
  useBrainDiveUi,
  type HoveredSubModulePayload,
  type InspectedSchematicPart,
  type PulseBurstPayload,
} from "@/lib/brainDiveStore";
import { triggerQuantizedChipFlourish } from "@/lib/symphonyAudio";
import { sampleSymphonyClock, useSymphonyUi } from "@/lib/symphonyStore";
import {
  getThemePaletteSnapshot,
  subscribeThemePalette,
} from "@/lib/themeMotionStore";
import { createPlaceholderTexture } from "./brainShaders";
import {
  createPhotonSolitonGeometry,
  type BuiltStopNeuronData,
} from "./neurons/neuronParts";
import {
  MAX_PACKET_SLOTS,
  MAX_STEP_RINGS,
  buildBrainAxonNetwork,
  populateMusicalLinkageLayout,
  type MusicalPacketSlot,
} from "./neurons/splinePath";
import {
  createActionPotentialPacketShaderParams,
  createAxonCoreShaderParams,
  createBackplaneLatticeShaderParams,
  createBackplaneViaPointShaderParams,
  createCrystalShellShaderParams,
  createDendriteTraceShaderParams,
  createMicroHardwareShaderParams,
  createMusicalStepRingShaderParams,
  createSiliconCoreShaderParams,
  createSynapticHaloPointShaderParams,
} from "./neuronShaders";
import { REGION_INDEX_MAP, type ResolvedThemePalette } from "./types";

interface SiliconNeuronNetworkProps {
  reducedMotion: boolean;
  isMobile: boolean;
  previewRegionId?: BrainRegionId | null;
}

interface LoadedStopBundle {
  regionId: BrainRegionId;
  stopIndex: number;
  regionIdx: number;
  data: BuiltStopNeuronData;
  maskTex: Texture;
  normalTex: Texture;
}

const STOP_LOADERS: Record<
  BrainRegionId,
  () => Promise<{ buildStopNeuron: () => BuiltStopNeuronData }>
> = {
  thalamus: () => import("./neurons/stop01About"),
  occipital: () => import("./neurons/stop05Portfolio"),
  frontal: () => import("./neurons/stop02Experience"),
  temporal: () => import("./neurons/stop04Skills"),
  hippocampus: () => import("./neurons/stop03Competencies"),
  brainstem: () => import("./neurons/stop08Contact"),
};

function resolveRegionHex(
  accent: "primary" | "secondary" | "tertiary" | "quaternary" | "quinary",
  palette: ResolvedThemePalette
): string {
  return palette[accent];
}

function resolveDichroicComplementHex(
  accent: "primary" | "secondary" | "tertiary" | "quaternary" | "quinary",
  palette: ResolvedThemePalette
): string {
  switch (accent) {
    case "primary":
      return palette.secondary;
    case "secondary":
      return palette.primary;
    case "tertiary":
      return palette.secondary;
    case "quaternary":
      return palette.secondary;
    case "quinary":
      return palette.tertiary;
  }
}

function isPointerOverUiSurface(e: ThreeEvent<PointerEvent | MouseEvent>): boolean {
  const target = e.nativeEvent.target as Element | null;
  return Boolean(target?.closest("[data-ui-surface]"));
}

const TMP_POS = new Vector3();
const TMP_TANGENT = new Vector3();
const TMP_QUAT = new Quaternion();
const TMP_SCALE = new Vector3(1, 1, 1);
const TMP_MAT = new Matrix4();
const TMP_LOCAL_HIT = new Vector3();
const AXIS_Y = new Vector3(0, 1, 0);

// ── Lazily Streamed Per-Stop High-Craft Hardware-Neuron Component ──────────

interface StopNeuronAssemblyProps {
  bundle: LoadedStopBundle;
  sharedSmdGeo: BoxGeometry;
  sharedBgaGeo: SphereGeometry;
  reducedMotion: boolean;
  isMobile: boolean;
  previewRegionRef: React.RefObject<BrainRegionId | null>;
  revealRef: React.RefObject<number>;
  inspectedPart: InspectedSchematicPart | null;
  hoveredSubModule: HoveredSubModulePayload | null;
  stageMode: "hero" | "transit" | "section";
  pulseBurst: PulseBurstPayload | null;
  onBurstFired: (regionIdx: number) => void;
}

function StopNeuronAssembly({
  bundle,
  sharedSmdGeo,
  sharedBgaGeo,
  reducedMotion,
  isMobile,
  previewRegionRef,
  revealRef,
  inspectedPart,
  hoveredSubModule,
  stageMode,
  pulseBurst,
  onBurstFired,
}: StopNeuronAssemblyProps) {
  const { invalidate } = useThree();
  const groupRef = useRef<Group>(null);
  const smdInstRef = useRef<InstancedMesh>(null);
  const bgaInstRef = useRef<InstancedMesh>(null);

  const somaCoreMatRef = useRef<ShaderMaterial>(null);
  const somaShellBackMatRef = useRef<ShaderMaterial>(null);
  const somaShellFrontMatRef = useRef<ShaderMaterial>(null);
  const memoryCoreMatRef = useRef<ShaderMaterial>(null);
  const memoryShellBackMatRef = useRef<ShaderMaterial>(null);
  const memoryShellFrontMatRef = useRef<ShaderMaterial>(null);
  const dendriteBusMatRef = useRef<ShaderMaterial>(null);
  const dendriteRibbonMatRef = useRef<ShaderMaterial>(null);
  const smdMatRef = useRef<ShaderMaterial>(null);
  const bgaMatRef = useRef<ShaderMaterial>(null);
  const haloMatRef = useRef<ShaderMaterial>(null);

  const hoveredRoleRef = useRef<NeuralPartRole | null>(null);
  const inspectedPartRef = useRef<InspectedSchematicPart | null>(inspectedPart);
  const hoveredSubModuleRef = useRef<HoveredSubModulePayload | null>(hoveredSubModule);
  const stageModeRef = useRef<"hero" | "transit" | "section">(stageMode);
  const lastHandledBurstCountRef = useRef<number | null>(null);
  const animRef = useRef({
    nodeReveal: 0,
    somaHover: 0,
    memoryHover: 0,
    dendriteHover: 0,
    axonHover: 0,
    burst: 0,
    activeSubPart: 0,
    subPartFocus: 0,
  });

  const regionMeta = BRAIN_REGIONS[bundle.regionIdx];
  const hasMemoryShell = bundle.data.memoryShellGeo !== null;

  const shaderBundle = useMemo(() => {
    const p = getThemePaletteSnapshot();
    const accentHex = resolveRegionHex(regionMeta.accent, p);
    const secondaryHex = resolveDichroicComplementHex(regionMeta.accent, p);
    const sharedOpts = {
      maskMap: bundle.maskTex,
      normalMap: bundle.normalTex,
      accentHex,
      secondaryHex,
      palette: p,
    };

    return {
      somaCoreShader: createSiliconCoreShaderParams(sharedOpts),
      somaShellBackShader: createCrystalShellShaderParams({
        ...sharedOpts,
        pass: "back",
        strataMode: false,
      }),
      somaShellFrontShader: createCrystalShellShaderParams({
        ...sharedOpts,
        pass: "front",
        strataMode: false,
      }),
      memoryCoreShader: createSiliconCoreShaderParams(sharedOpts),
      memoryShellBackShader: hasMemoryShell
        ? createCrystalShellShaderParams({
            ...sharedOpts,
            pass: "back",
            strataMode: true,
          })
        : null,
      memoryShellFrontShader: hasMemoryShell
        ? createCrystalShellShaderParams({
            ...sharedOpts,
            pass: "front",
            strataMode: true,
          })
        : null,
      dendriteBusShader: createDendriteTraceShaderParams({
        accentHex,
        secondaryHex,
        primaryHex: p.primary,
        palette: p,
        pass: "opaque-bus",
      }),
      dendriteRibbonShader: createDendriteTraceShaderParams({
        accentHex,
        secondaryHex,
        primaryHex: p.primary,
        palette: p,
        pass: "crystal-ribbon",
      }),
      smdShader: createMicroHardwareShaderParams("smd", p, accentHex, secondaryHex),
      bgaShader: createMicroHardwareShaderParams("bga", p, accentHex, secondaryHex),
      haloShader: createSynapticHaloPointShaderParams({
        accentHex,
        palette: p,
      }),
    };
  }, [bundle.maskTex, bundle.normalTex, hasMemoryShell, regionMeta.accent]);

  // Populate static SMD capacitor & gold BGA solder ball instance matrices
  useEffect(() => {
    const smdMesh = smdInstRef.current;
    if (smdMesh) {
      for (let i = 0; i < bundle.data.smdMatrices.length; i++) {
        smdMesh.setMatrixAt(i, bundle.data.smdMatrices[i]);
      }
      smdMesh.instanceMatrix.needsUpdate = true;
    }

    const bgaMesh = bgaInstRef.current;
    if (bgaMesh) {
      for (let i = 0; i < bundle.data.bgaMatrices.length; i++) {
        bgaMesh.setMatrixAt(i, bundle.data.bgaMatrices[i]);
      }
      bgaMesh.instanceMatrix.needsUpdate = true;
    }
    invalidate();
  }, [bundle.data.bgaMatrices, bundle.data.smdMatrices, invalidate]);

  // Dispose stop geometries cleanly on unmount
  useEffect(() => {
    return () => {
      bundle.data.somaCoreGeo.dispose();
      bundle.data.somaShellGeo.dispose();
      bundle.data.memoryCoreGeo.dispose();
      bundle.data.memoryShellGeo?.dispose();
      bundle.data.dendriteBusGeo.dispose();
      bundle.data.dendriteRibbonGeo.dispose();
      bundle.data.haloPointsGeo.dispose();
    };
  }, [bundle.data]);

  // Live CSS Theme Uniform Sync
  useEffect(() => {
    const syncTheme = () => {
      const p = getThemePaletteSnapshot();
      const isLightVal = p.isLight ? 1 : 0;
      const accentHex = resolveRegionHex(regionMeta.accent, p);
      const secHex = resolveDichroicComplementHex(regionMeta.accent, p);

      const syncPackageTheme = (mat: ShaderMaterial | null) => {
        if (!mat) return;
        const u = mat.uniforms;
        u.uIsLight.value = isLightVal;
        u.uAccent.value.set(accentHex);
        u.uSecondary.value.set(secHex);
        u.uSurface.value.set(p.surfaceColor);
        u.uBoard.value.set(p.boardColor);
        u.uPrimary.value.set(p.primary);
        u.uQuaternary.value.set(p.quaternary);
      };

      syncPackageTheme(somaCoreMatRef.current);
      syncPackageTheme(somaShellBackMatRef.current);
      syncPackageTheme(somaShellFrontMatRef.current);
      syncPackageTheme(memoryCoreMatRef.current);
      syncPackageTheme(memoryShellBackMatRef.current);
      syncPackageTheme(memoryShellFrontMatRef.current);

      const syncDendriteTheme = (mat: ShaderMaterial | null) => {
        if (!mat) return;
        const u = mat.uniforms;
        u.uIsLight.value = isLightVal;
        u.uAccent.value.set(accentHex);
        u.uSecondary.value.set(secHex);
        u.uPrimary.value.set(p.primary);
        u.uQuaternary.value.set(p.quaternary);
        u.uSurface.value.set(p.surfaceColor);
      };

      syncDendriteTheme(dendriteBusMatRef.current);
      syncDendriteTheme(dendriteRibbonMatRef.current);

      if (smdMatRef.current) {
        const u = smdMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uQuaternary.value.set(p.quaternary);
        u.uAccent.value.set(accentHex);
        u.uSecondary.value.set(secHex);
      }
      if (bgaMatRef.current) {
        const u = bgaMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uQuaternary.value.set(p.quaternary);
        u.uAccent.value.set(accentHex);
        u.uSecondary.value.set(secHex);
      }
      if (haloMatRef.current) {
        const targetBlending = p.isLight ? NormalBlending : AdditiveBlending;
        haloMatRef.current.uniforms.uIsLight.value = isLightVal;
        haloMatRef.current.uniforms.uAccent.value.set(accentHex);
        haloMatRef.current.uniforms.uQuaternary.value.set(p.quaternary);
        if (haloMatRef.current.blending !== targetBlending) {
          haloMatRef.current.blending = targetBlending;
          haloMatRef.current.needsUpdate = true;
        }
      }
      invalidate();
    };

    syncTheme();
    return subscribeThemePalette(syncTheme);
  }, [invalidate, regionMeta.accent]);

  // Sync external 2D/3D inspection & trigger 2D-initiated GLSL burst shockwaves
  useEffect(() => {
    inspectedPartRef.current = inspectedPart;
    invalidate();
  }, [inspectedPart, invalidate]);

  useEffect(() => {
    hoveredSubModuleRef.current = hoveredSubModule;
    invalidate();
  }, [hoveredSubModule, invalidate]);

  useEffect(() => {
    stageModeRef.current = stageMode;
  }, [stageMode]);

  useEffect(() => {
    if (!pulseBurst) return;
    if (lastHandledBurstCountRef.current === null) {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const isFreshMountBurst =
        pulseBurst.regionId === bundle.regionId && now - pulseBurst.firedAt < 900;
      lastHandledBurstCountRef.current = isFreshMountBurst
        ? pulseBurst.count - 1
        : pulseBurst.count;
    }
    if (pulseBurst.count <= lastHandledBurstCountRef.current) return;
    lastHandledBurstCountRef.current = pulseBurst.count;
    if (pulseBurst.regionId !== bundle.regionId) return;
    animRef.current.burst = 1.0;
    onBurstFired(bundle.regionIdx);
    invalidate();
  }, [bundle.regionId, bundle.regionIdx, invalidate, onBurstFired, pulseBurst]);

  // Per-frame proximity culling + smooth node reveal + musical dendrite uniform ticks
  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const elapsed = reducedMotion ? 1.8 : state.clock.elapsedTime;
    const dive = getTransientDiveState();
    const globalReveal = revealRef.current;

    const previewStop = previewRegionRef.current
      ? BRAIN_REGION_BY_ID[previewRegionRef.current].stopIndex
      : -1;
    const focusStop = previewStop > 0 ? previewStop : dive.continuousStop;
    const distFromFocus = Math.abs(bundle.stopIndex - focusStop);
    const inWindow = globalReveal > 0.01 && distFromFocus <= (isMobile ? 2.0 : 2.45);
    if (!inWindow && hoveredRoleRef.current !== null) {
      hoveredRoleRef.current = null;
    }

    const inspected = inspectedPartRef.current;
    const activeRole: NeuralPartRole | null =
      hoveredRoleRef.current ??
      (inspected?.regionId === bundle.regionId ? inspected.partRole : null);

    const anim = animRef.current;
    const targetNodeReveal = inWindow ? 1 : 0;

    const hoveredSub = hoveredSubModuleRef.current;
    let targetSubPart = anim.activeSubPart;
    let targetSubFocus = 0;
    if (hoveredSub?.regionId === bundle.regionId) {
      targetSubPart = hoveredSub.index;
      targetSubFocus = 1.0;
    } else if (
      dive.activeRegionIndex === bundle.regionIdx &&
      stageModeRef.current === "section"
    ) {
      targetSubPart = dive.scrollSubModuleFloat;
      targetSubFocus = 0.68;
    }

    if (reducedMotion) {
      anim.nodeReveal = targetNodeReveal;
      anim.somaHover = activeRole === "soma" ? 1 : 0;
      anim.memoryHover = activeRole === "memory" ? 1 : 0;
      anim.dendriteHover = activeRole === "dendrite" ? 1 : 0;
      anim.axonHover = activeRole === "axon" ? 1 : 0;
      anim.burst = 0;
      anim.activeSubPart = targetSubPart;
      anim.subPartFocus = targetSubFocus;
    } else {
      damp(anim, "nodeReveal", targetNodeReveal, 0.16, delta);
      damp(anim, "activeSubPart", targetSubPart, 0.14, delta);
      damp(anim, "subPartFocus", targetSubFocus, 0.14, delta);
      const rate = Math.min(1, delta * 10);
      anim.somaHover += ((activeRole === "soma" ? 1 : 0) - anim.somaHover) * rate;
      anim.memoryHover += ((activeRole === "memory" ? 1 : 0) - anim.memoryHover) * rate;
      anim.dendriteHover += ((activeRole === "dendrite" ? 1 : 0) - anim.dendriteHover) * rate;
      anim.axonHover += ((activeRole === "axon" ? 1 : 0) - anim.axonHover) * rate;
      anim.burst = Math.max(0, anim.burst - delta * 0.85);
    }

    if (groupRef.current) {
      groupRef.current.visible = anim.nodeReveal > 0.01 && globalReveal > 0.01;
    }
    if (anim.nodeReveal <= 0.01 || globalReveal <= 0.01) return;

    const isFocused =
      dive.activeRegionIndex === bundle.regionIdx || previewStop === bundle.stopIndex
        ? 1
        : 0;
    const clock = sampleSymphonyClock();
    const dVoice = clock.voices.dendrite;
    const voiceEnergy =
      dVoice.currentNote.velocity > 0.01
        ? 0.45 + 0.55 * dVoice.currentNote.velocity
        : 0.22;
    const rmVal = reducedMotion ? 1 : 0;
    const subPartCount = Math.max(1, regionMeta.subModules.length);

    const tickPackageUniforms = (
      mat: ShaderMaterial | null,
      hoverVal: number,
      focusVal: number
    ) => {
      if (!mat) return;
      const u = mat.uniforms;
      u.uTime.value = elapsed;
      u.uHover.value = hoverVal;
      u.uBurst.value = anim.burst;
      u.uFocus.value = focusVal;
      u.uReveal.value = globalReveal;
      u.uNodeReveal.value = anim.nodeReveal;
      u.uVoiceEnergy.value = voiceEnergy;
      u.uReducedMotion.value = rmVal;
      u.uActiveSubPart.value = anim.activeSubPart;
      u.uSubPartFocus.value = anim.subPartFocus;
      u.uSubPartCount.value = subPartCount;
    };

    const somaFocus = isFocused + anim.axonHover * 1.2;
    tickPackageUniforms(somaCoreMatRef.current, anim.somaHover, somaFocus);
    tickPackageUniforms(somaShellBackMatRef.current, anim.somaHover, somaFocus);
    tickPackageUniforms(somaShellFrontMatRef.current, anim.somaHover, somaFocus);
    tickPackageUniforms(memoryCoreMatRef.current, anim.memoryHover, isFocused);
    tickPackageUniforms(memoryShellBackMatRef.current, anim.memoryHover, isFocused);
    tickPackageUniforms(memoryShellFrontMatRef.current, anim.memoryHover, isFocused);

    const tickDendriteUniforms = (mat: ShaderMaterial | null) => {
      if (!mat) return;
      const u = mat.uniforms;
      u.uTime.value = elapsed;
      u.uHover.value = anim.dendriteHover;
      u.uBurst.value = anim.burst;
      u.uReveal.value = globalReveal;
      u.uNodeReveal.value = anim.nodeReveal;
      u.uReducedMotion.value = rmVal;
      u.uStepsPerLink.value = dVoice.stepsPerLink;
      u.uStepFrac.value = reducedMotion ? 0.5 : dVoice.glideT;
      u.uStepArrival.value = reducedMotion ? 0.25 : dVoice.arrivalFlash;
      u.uVoiceEnergy.value = voiceEnergy;
      u.uActiveSubPart.value = anim.activeSubPart;
      u.uSubPartFocus.value = anim.subPartFocus;
      u.uSubPartCount.value = subPartCount;
    };

    tickDendriteUniforms(dendriteBusMatRef.current);
    tickDendriteUniforms(dendriteRibbonMatRef.current);
    if (smdMatRef.current) {
      const u = smdMatRef.current.uniforms;
      u.uTime.value = elapsed;
      u.uReveal.value = globalReveal;
      u.uNodeReveal.value = anim.nodeReveal;
      u.uReducedMotion.value = rmVal;
    }
    if (bgaMatRef.current) {
      const u = bgaMatRef.current.uniforms;
      u.uTime.value = elapsed;
      u.uReveal.value = globalReveal;
      u.uNodeReveal.value = anim.nodeReveal;
      u.uReducedMotion.value = rmVal;
    }
    if (haloMatRef.current) {
      const u = haloMatRef.current.uniforms;
      u.uTime.value = elapsed;
      u.uPixelRatio.value = state.viewport.dpr * (1 + anim.axonHover * 0.65);
      u.uReveal.value = globalReveal * (1 + anim.axonHover * 0.55);
      u.uNodeReveal.value = anim.nodeReveal;
    }
  });

  const resolveNearestSubModuleIndex = (
    e: ThreeEvent<PointerEvent | MouseEvent>
  ): number => {
    const centers = bundle.data.subModuleCenters;
    const maxIdx = Math.max(0, regionMeta.subModules.length - 1);
    if (groupRef.current && centers.length > 0) {
      groupRef.current.worldToLocal(TMP_LOCAL_HIT.copy(e.point));
      let bestIdx = 0;
      let bestDistSq = Infinity;
      for (let k = 0; k < centers.length; k++) {
        const c = centers[k];
        const dx = TMP_LOCAL_HIT.x - c[0];
        const dy = TMP_LOCAL_HIT.y - c[1];
        const dz = TMP_LOCAL_HIT.z - c[2];
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = k;
        }
      }
      return Math.min(maxIdx, bestIdx);
    }
    const fallback =
      hoveredSubModuleRef.current?.regionId === bundle.regionId
        ? hoveredSubModuleRef.current.index
        : 0;
    return Math.max(0, Math.min(maxIdx, fallback));
  };

  const handlePointer =
    (role: NeuralPartRole) => (e: ThreeEvent<PointerEvent>) => {
      if (getTransientDiveState().continuousStop <= 0.4) return;
      if (isPointerOverUiSurface(e)) {
        if (hoveredRoleRef.current) {
          hoveredRoleRef.current = null;
          document.body.style.cursor = "";
          setHoveredHardwareCallout(null);
          invalidate();
        }
        return;
      }
      e.stopPropagation();
      document.body.style.cursor = "pointer";
      hoveredRoleRef.current = role;
      const callout = regionMeta.callouts[role];
      const subIdx = resolveNearestSubModuleIndex(e);
      const subModule = regionMeta.subModules[subIdx];
      setHoveredHardwareCallout({
        regionId: bundle.regionId,
        callout,
        subModule,
        clientX: e.nativeEvent.clientX,
        clientY: e.nativeEvent.clientY,
      });
      invalidate();
    };

  const handleOut = (role: NeuralPartRole) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (hoveredRoleRef.current === role) {
      hoveredRoleRef.current = null;
      document.body.style.cursor = "";
      setHoveredHardwareCallout(null);
      invalidate();
    }
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (getTransientDiveState().continuousStop <= 0.4) return;
    if (isPointerOverUiSurface(e)) return;
    e.stopPropagation();
    const subIdx = resolveNearestSubModuleIndex(e);
    animRef.current.burst = 1.0;
    onBurstFired(bundle.regionIdx);
    lastHandledBurstCountRef.current = (pulseBurst?.count ?? 0) + 1;
    triggerHardwarePulseBurst(bundle.regionId);
    navigateToSubModule(bundle.regionId, subIdx);
    invalidate();
  };

  return (
    <group
      ref={groupRef}
      position={[
        regionMeta.anchor3D[0],
        regionMeta.anchor3D[1],
        regionMeta.anchor3D[2],
      ]}
      visible={false}
      name={`silicon-neuron-${bundle.regionId}`}
    >
      {/* Bucket 0 (renderOrder={0}): Opaque Internal Silicon Cores, Copper Bus & BGA Balls */}
      <mesh
        geometry={bundle.data.somaCoreGeo}
        renderOrder={0}
        onPointerMove={handlePointer("soma")}
        onPointerOut={handleOut("soma")}
        onClick={handleClick}
      >
        <shaderMaterial ref={somaCoreMatRef} args={[shaderBundle.somaCoreShader]} />
      </mesh>

      <mesh
        geometry={bundle.data.memoryCoreGeo}
        renderOrder={0}
        onPointerMove={handlePointer("memory")}
        onPointerOut={handleOut("memory")}
        onClick={handleClick}
      >
        <shaderMaterial
          ref={memoryCoreMatRef}
          args={[shaderBundle.memoryCoreShader]}
        />
      </mesh>

      <mesh
        geometry={bundle.data.dendriteBusGeo}
        renderOrder={0}
        onPointerMove={handlePointer("dendrite")}
        onPointerOut={handleOut("dendrite")}
        onClick={handleClick}
      >
        <shaderMaterial
          ref={dendriteBusMatRef}
          args={[shaderBundle.dendriteBusShader]}
        />
      </mesh>

      {bundle.data.bgaMatrices.length > 0 && (
        <instancedMesh
          ref={bgaInstRef}
          args={[sharedBgaGeo, undefined, bundle.data.bgaMatrices.length]}
          frustumCulled={false}
          renderOrder={0}
        >
          <shaderMaterial ref={bgaMatRef} args={[shaderBundle.bgaShader]} />
        </instancedMesh>
      )}

      {/* Bucket 2 (renderOrder={2}): Far-Side BackSide Crystal Prism Shells */}
      <mesh geometry={bundle.data.somaShellGeo} renderOrder={2}>
        <shaderMaterial
          ref={somaShellBackMatRef}
          args={[shaderBundle.somaShellBackShader]}
        />
      </mesh>

      {bundle.data.memoryShellGeo && shaderBundle.memoryShellBackShader && (
        <mesh geometry={bundle.data.memoryShellGeo} renderOrder={2}>
          <shaderMaterial
            ref={memoryShellBackMatRef}
            args={[shaderBundle.memoryShellBackShader]}
          />
        </mesh>
      )}

      {/* Bucket 3 (renderOrder={3}): FrontSide Crystal Prism Shells, Glass Ribbons & Smoked-Crystal SMDs */}
      <mesh
        geometry={bundle.data.somaShellGeo}
        renderOrder={3}
        onPointerMove={handlePointer("soma")}
        onPointerOut={handleOut("soma")}
        onClick={handleClick}
      >
        <shaderMaterial
          ref={somaShellFrontMatRef}
          args={[shaderBundle.somaShellFrontShader]}
        />
      </mesh>

      {bundle.data.memoryShellGeo && shaderBundle.memoryShellFrontShader && (
        <mesh
          geometry={bundle.data.memoryShellGeo}
          renderOrder={3}
          onPointerMove={handlePointer("memory")}
          onPointerOut={handleOut("memory")}
          onClick={handleClick}
        >
          <shaderMaterial
            ref={memoryShellFrontMatRef}
            args={[shaderBundle.memoryShellFrontShader]}
          />
        </mesh>
      )}

      <mesh
        geometry={bundle.data.dendriteRibbonGeo}
        renderOrder={3}
        onPointerMove={handlePointer("dendrite")}
        onPointerOut={handleOut("dendrite")}
        onClick={handleClick}
      >
        <shaderMaterial
          ref={dendriteRibbonMatRef}
          args={[shaderBundle.dendriteRibbonShader]}
        />
      </mesh>

      {bundle.data.smdMatrices.length > 0 && (
        <instancedMesh
          ref={smdInstRef}
          args={[sharedSmdGeo, undefined, bundle.data.smdMatrices.length]}
          frustumCulled={false}
          renderOrder={3}
        >
          <shaderMaterial ref={smdMatRef} args={[shaderBundle.smdShader]} />
        </instancedMesh>
      )}

      {/* Bucket 4 (renderOrder={5}): Local Synaptic Particle Halo */}
      <points geometry={bundle.data.haloPointsGeo} renderOrder={5}>
        <shaderMaterial ref={haloMatRef} args={[shaderBundle.haloShader]} />
      </points>
    </group>
  );
}

// ── Main Exported Sub-Cortical Network & Progressive Streamer ──────────────

export function SiliconNeuronNetwork({
  reducedMotion,
  isMobile,
  previewRegionId = null,
}: SiliconNeuronNetworkProps) {
  const { gl, invalidate } = useThree();

  const rootNetworkGroupRef = useRef<Group>(null);
  const primarySheathMatRef = useRef<ShaderMaterial>(null);
  const primaryCoreMatRef = useRef<ShaderMaterial>(null);
  const collateralSheathMatRefs = useRef<(ShaderMaterial | null)[]>([]);
  const collateralCoreMatRefs = useRef<(ShaderMaterial | null)[]>([]);
  const stepRingMatRef = useRef<ShaderMaterial>(null);
  const packetMatRef = useRef<ShaderMaterial>(null);
  const backplaneLinesMatRef = useRef<ShaderMaterial>(null);
  const backplaneViaMatRef = useRef<ShaderMaterial>(null);
  const relayCoreMatRef = useRef<ShaderMaterial>(null);
  const relayShellBackMatRef = useRef<ShaderMaterial>(null);
  const relayShellFrontMatRef = useRef<ShaderMaterial>(null);
  const relayBusMatRef = useRef<ShaderMaterial>(null);
  const relayRibbonMatRef = useRef<ShaderMaterial>(null);
  const relaySmdMatRef = useRef<ShaderMaterial>(null);
  const beaconMatRef = useRef<MeshBasicMaterial>(null);

  const stepRingInstRef = useRef<InstancedMesh>(null);
  const packetInstRef = useRef<InstancedMesh>(null);
  const relaySmdInstRef = useRef<InstancedMesh>(null);
  const beaconInstRef = useRef<InstancedMesh>(null);

  const { inspectedPart, pulseBurst, hoveredSubModule, stageMode } = useBrainDiveUi();
  const { presetId } = useSymphonyUi();

  const previewRegionRef = useRef<BrainRegionId | null>(previewRegionId);
  const inspectedPartRef = useRef<InspectedSchematicPart | null>(inspectedPart);
  const unmountedRef = useRef(false);
  const evaluateHorizonRef = useRef<((continuousStop: number) => void) | null>(null);
  const triggerStopLoadRef = useRef<((idx: number) => void) | null>(null);
  const revealRef = useRef(0);
  const animStateRef = useRef({
    lastBurstRegionIdx: -1,
    globalBurstBoost: 0,
    reveal: 0,
    axonInspectBoost: 0,
  });

  const activeSlotsRef = useRef<MusicalPacketSlot[]>([]);
  const activeSlotCountRef = useRef(0);
  const ringMatrixScratchRef = useRef<Float32Array>(
    new Float32Array(MAX_STEP_RINGS * 16)
  );

  const [loadedBundles, setLoadedBundles] = useState<(LoadedStopBundle | null)[]>(
    () => Array(BRAIN_REGIONS.length).fill(null)
  );
  const requestedStopSetRef = useRef<Set<number>>(new Set());
  const texturePairCacheRef = useRef<
    Map<NeuronTextureFamily, Promise<{ maskTex: Texture; normalTex: Texture }>>
  >(new Map());
  const loadedTexturesRef = useRef<Set<Texture>>(new Set());

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  useEffect(() => {
    previewRegionRef.current = previewRegionId;
    evaluateHorizonRef.current?.(getTransientDiveState().continuousStop);
    invalidate();
  }, [invalidate, previewRegionId]);

  useEffect(() => {
    inspectedPartRef.current = inspectedPart;
    if (inspectedPart) {
      triggerStopLoadRef.current?.(REGION_INDEX_MAP[inspectedPart.regionId]);
    }
    invalidate();
  }, [inspectedPart, invalidate]);

  useEffect(() => {
    if (!pulseBurst) return;
    triggerStopLoadRef.current?.(REGION_INDEX_MAP[pulseBurst.regionId]);
    invalidate();
  }, [invalidate, pulseBurst]);

  const networkSpecs = useMemo(() => {
    const initialPalette = getThemePaletteSnapshot();
    const axonNetwork = buildBrainAxonNetwork(isMobile);

    // Pre-allocate step-ring geometry + instanced buffer (`MAX_STEP_RINGS = 256`)
    const stepRingGeo = axonNetwork.stepRingGeo;
    stepRingGeo.setAttribute(
      "aRingMeta",
      new InstancedBufferAttribute(new Float32Array(MAX_STEP_RINGS * 4), 4)
    );

    // Pre-allocate sleek comet-tailed photon soliton geometry (`MAX_PACKET_SLOTS = 256`)
    const packetGeo = createPhotonSolitonGeometry();
    packetGeo.setAttribute(
      "aAccentIndex",
      new InstancedBufferAttribute(new Float32Array(MAX_PACKET_SLOTS), 1)
    );
    packetGeo.setAttribute(
      "aRegionIndex",
      new InstancedBufferAttribute(new Float32Array(MAX_PACKET_SLOTS), 1)
    );
    packetGeo.setAttribute(
      "aNoteVelocity",
      new InstancedBufferAttribute(new Float32Array(MAX_PACKET_SLOTS), 1)
    );

    const primarySheathShader = createAxonCoreShaderParams(initialPalette, "sheath");
    const primaryCoreShader = createAxonCoreShaderParams(initialPalette, "core");
    const collateralSheathShaders = axonNetwork.collateralAxons.map(() =>
      createAxonCoreShaderParams(initialPalette, "sheath")
    );
    const collateralCoreShaders = axonNetwork.collateralAxons.map(() =>
      createAxonCoreShaderParams(initialPalette, "core")
    );

    const stepRingShader = createMusicalStepRingShaderParams(initialPalette);
    const packetShader = createActionPotentialPacketShaderParams(initialPalette);
    const backplaneLinesShader = createBackplaneLatticeShaderParams(initialPalette);
    const backplaneViaShader = createBackplaneViaPointShaderParams(initialPalette);

    const relayMaskTex = createPlaceholderTexture(90, 210, 230, 255);
    const relayNormalTex = createPlaceholderTexture(128, 128, 255, 255);
    const relaySharedOpts = {
      maskMap: relayMaskTex,
      normalMap: relayNormalTex,
      accentHex: initialPalette.tertiary,
      secondaryHex: initialPalette.primary,
      palette: initialPalette,
    };
    const relayCoreShader = createSiliconCoreShaderParams(relaySharedOpts);
    const relayShellBackShader = createCrystalShellShaderParams({
      ...relaySharedOpts,
      pass: "back",
    });
    const relayShellFrontShader = createCrystalShellShaderParams({
      ...relaySharedOpts,
      pass: "front",
    });
    const relayBusShader = createDendriteTraceShaderParams({
      accentHex: initialPalette.primary,
      secondaryHex: initialPalette.tertiary,
      primaryHex: initialPalette.primary,
      palette: initialPalette,
      pass: "opaque-bus",
    });
    const relayRibbonShader = createDendriteTraceShaderParams({
      accentHex: initialPalette.quaternary,
      secondaryHex: initialPalette.tertiary,
      primaryHex: initialPalette.primary,
      palette: initialPalette,
      pass: "crystal-ribbon",
    });
    const relaySmdShader = createMicroHardwareShaderParams(
      "smd",
      initialPalette,
      initialPalette.primary,
      initialPalette.tertiary
    );

    const sharedSmdGeo = new BoxGeometry(0.024, 0.012, 0.014);
    const sharedBgaGeo = new SphereGeometry(0.012, 10, 8);
    const beaconGeo = new SphereGeometry(0.09, 12, 10);

    return {
      initialIsLight: initialPalette.isLight,
      initialQuaternaryHex: initialPalette.quaternary,
      initialSecondaryHex: initialPalette.secondary,
      axonNetwork,
      primarySheathShader,
      primaryCoreShader,
      collateralSheathShaders,
      collateralCoreShaders,
      stepRingShader,
      packetGeo,
      packetShader,
      backplaneLinesShader,
      backplaneViaShader,
      relayMaskTex,
      relayNormalTex,
      relayCoreShader,
      relayShellBackShader,
      relayShellFrontShader,
      relayBusShader,
      relayRibbonShader,
      relaySmdShader,
      sharedSmdGeo,
      sharedBgaGeo,
      beaconGeo,
    };
  }, [isMobile]);

  // Progressive Scroll-Horizon Streamer (0 interior stops fetched at scrollY = 0)
  useEffect(() => {
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const textureCache = texturePairCacheRef.current;
    const loadedTextures = loadedTexturesRef.current;
    const requestedStops = requestedStopSetRef.current;

    const loadTexturePairOnce = (
      family: NeuronTextureFamily
    ): Promise<{ maskTex: Texture; normalTex: Texture }> => {
      const existing = textureCache.get(family);
      if (existing) return existing;

      const loader = new TextureLoader();
      const loadLinear = (url: string): Promise<Texture> =>
        new Promise((resolve) => {
          loader.load(
            url,
            (tex) => {
              tex.colorSpace = LinearSRGBColorSpace;
              tex.anisotropy = maxAniso;
              tex.needsUpdate = true;
              if (unmountedRef.current) {
                tex.dispose();
              } else {
                loadedTextures.add(tex);
              }
              resolve(tex);
            },
            undefined,
            () => {
              const placeholder = createPlaceholderTexture(128, 128, 255, 255);
              if (unmountedRef.current) {
                placeholder.dispose();
              } else {
                loadedTextures.add(placeholder);
              }
              resolve(placeholder);
            }
          );
        });

      const promise = Promise.all([
        loadLinear(`/brain/neurons/${family}-mask.webp`),
        loadLinear(`/brain/neurons/${family}-normal.webp`),
      ]).then(([maskTex, normalTex]) => ({ maskTex, normalTex }));

      textureCache.set(family, promise);
      return promise;
    };

    const triggerStopLoad = (idx: number) => {
      if (idx < 0 || idx >= BRAIN_REGIONS.length) return;
      if (requestedStops.has(idx)) return;
      requestedStops.add(idx);

      const regionMeta = BRAIN_REGIONS[idx];
      Promise.all([
        STOP_LOADERS[regionMeta.id](),
        loadTexturePairOnce(regionMeta.textureFamily),
      ])
        .then(([mod, texPair]) => {
          if (unmountedRef.current) {
            requestedStops.delete(idx);
            return;
          }
          const built = mod.buildStopNeuron();
          const bundle: LoadedStopBundle = {
            regionId: regionMeta.id,
            stopIndex: regionMeta.stopIndex,
            regionIdx: idx,
            data: built,
            maskTex: texPair.maskTex,
            normalTex: texPair.normalTex,
          };
          setLoadedBundles((prev) => {
            if (prev[idx]) return prev;
            const next = [...prev];
            next[idx] = bundle;
            return next;
          });
          invalidate();
        })
        .catch(() => {
          requestedStops.delete(idx);
        });
    };

    const evaluateHorizon = (continuousStop: number) => {
      const activePreview = previewRegionRef.current;
      const previewStop = activePreview
        ? BRAIN_REGION_BY_ID[activePreview].stopIndex
        : -1;
      const focusStop = previewStop > 0 ? previewStop : continuousStop;
      if (focusStop < 0.12) return;

      for (let i = 0; i < BRAIN_REGIONS.length; i++) {
        const stopNum = i + 1;
        if (Math.abs(stopNum - focusStop) <= 1.85) {
          triggerStopLoad(i);
        }
      }

      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (unmountedRef.current) return;
        for (let i = 0; i < BRAIN_REGIONS.length; i++) {
          const stopNum = i + 1;
          if (Math.abs(stopNum - focusStop) <= 2.95) {
            triggerStopLoad(i);
          }
        }
      }, 180);
    };

    triggerStopLoadRef.current = triggerStopLoad;
    evaluateHorizonRef.current = evaluateHorizon;
    evaluateHorizon(getTransientDiveState().continuousStop);
    if (inspectedPartRef.current) {
      triggerStopLoad(REGION_INDEX_MAP[inspectedPartRef.current.regionId]);
    }
    const unsub = subscribeTransientDive((dive) => {
      evaluateHorizon(dive.continuousStop);
    });

    return () => {
      triggerStopLoadRef.current = null;
      evaluateHorizonRef.current = null;
      if (idleTimer) clearTimeout(idleTimer);
      unsub();
      for (const tex of loadedTextures) {
        tex.dispose();
      }
      loadedTextures.clear();
      textureCache.clear();
      requestedStops.clear();
    };
  }, [gl, invalidate]);

  // Re-quantize physical step-rings & packet slot layout whenever score preset changes
  useEffect(() => {
    const preset = SYMPHONY_PRESET_BY_ID[presetId];
    const slots = activeSlotsRef.current;
    const ringMesh = stepRingInstRef.current;
    const ringMetaAttr = ringMesh
      ? (ringMesh.geometry.getAttribute("aRingMeta") as InstancedBufferAttribute | undefined)
      : undefined;
    const ringMetaArr = ringMetaAttr
      ? (ringMetaAttr.array as Float32Array)
      : new Float32Array(MAX_STEP_RINGS * 4);

    const { ringCount, slotCount } = populateMusicalLinkageLayout(
      networkSpecs.axonNetwork,
      preset,
      ringMatrixScratchRef.current,
      ringMetaArr,
      slots
    );
    activeSlotCountRef.current = slotCount;

    if (ringMesh) {
      ringMesh.count = ringCount;
      ringMesh.instanceMatrix.array.set(ringMatrixScratchRef.current);
      ringMesh.instanceMatrix.needsUpdate = true;
      if (ringMetaAttr) {
        ringMetaAttr.needsUpdate = true;
      }
    }

    const packetMesh = packetInstRef.current;
    if (packetMesh) {
      packetMesh.count = slotCount;
      const accentAttr = packetMesh.geometry.getAttribute(
        "aAccentIndex"
      ) as InstancedBufferAttribute;
      const regionAttr = packetMesh.geometry.getAttribute(
        "aRegionIndex"
      ) as InstancedBufferAttribute;
      const velocityAttr = packetMesh.geometry.getAttribute(
        "aNoteVelocity"
      ) as InstancedBufferAttribute;
      const accentArr = accentAttr.array as Float32Array;
      const regionArr = regionAttr.array as Float32Array;
      const velArr = velocityAttr.array as Float32Array;

      const clock = sampleSymphonyClock();
      for (let i = 0; i < slotCount; i++) {
        const slot = slots[i];
        accentArr[i] = slot.accentIndex;
        regionArr[i] = slot.regionIndex;

        const voice = clock.voices[slot.voiceTier];
        const pat = voice.pattern;
        const patIdx =
          (((voice.tickInt - slot.stepIndex) % pat.length) + pat.length) %
          pat.length;
        const note = pat[patIdx];
        const vel = note ? note.velocity : 0;
        velArr[i] = vel;

        if (vel <= 0.01) {
          TMP_SCALE.set(0, 0, 0);
          TMP_MAT.compose(TMP_POS.set(0, 0, 0), TMP_QUAT.identity(), TMP_SCALE);
        } else {
          const u = Math.max(
            0,
            Math.min(
              1,
              slot.uStart +
                ((slot.stepIndex + 0.5) / slot.stepsPerLink) *
                  (slot.uEnd - slot.uStart)
            )
          );
          slot.curve.getPointAt(u, TMP_POS);
          slot.curve.getTangentAt(u, TMP_TANGENT).normalize();
          TMP_QUAT.setFromUnitVectors(AXIS_Y, TMP_TANGENT);
          const radScale = 0.78 + 0.42 * vel;
          const lenScale = 0.72 + 0.52 * Math.min(1.7, note.gate);
          TMP_SCALE.set(radScale, lenScale, radScale);
          TMP_MAT.compose(TMP_POS, TMP_QUAT, TMP_SCALE);
        }
        packetMesh.setMatrixAt(i, TMP_MAT);
      }
      accentAttr.needsUpdate = true;
      regionAttr.needsUpdate = true;
      velocityAttr.needsUpdate = true;
      packetMesh.instanceMatrix.needsUpdate = true;
    }

    invalidate();
  }, [invalidate, networkSpecs, presetId]);

  useEffect(() => {
    const beaconMesh = beaconInstRef.current;
    if (beaconMesh) {
      const bMats = networkSpecs.axonNetwork.beaconMatrices;
      for (let i = 0; i < bMats.length; i++) {
        beaconMesh.setMatrixAt(i, bMats[i]);
      }
      beaconMesh.instanceMatrix.needsUpdate = true;
    }

    const relaySmdMesh = relaySmdInstRef.current;
    if (relaySmdMesh) {
      const rMats = networkSpecs.axonNetwork.corridorRelays.relaySmdMatrices;
      for (let i = 0; i < rMats.length; i++) {
        relaySmdMesh.setMatrixAt(i, rMats[i]);
      }
      relaySmdMesh.instanceMatrix.needsUpdate = true;
    }
    invalidate();
  }, [invalidate, networkSpecs]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
      networkSpecs.axonNetwork.primaryAxonTube.dispose();
      networkSpecs.axonNetwork.primaryInnerCoresGeo.dispose();
      for (const col of networkSpecs.axonNetwork.collateralAxons) {
        col.tubeGeo.dispose();
        col.innerCoreGeo.dispose();
      }
      networkSpecs.axonNetwork.stepRingGeo.dispose();
      networkSpecs.axonNetwork.ambientNodesGeo.dispose();
      networkSpecs.axonNetwork.ambientLinesGeo.dispose();
      networkSpecs.axonNetwork.corridorRelays.relayCoreGeo.dispose();
      networkSpecs.axonNetwork.corridorRelays.relayShellGeo.dispose();
      networkSpecs.axonNetwork.corridorRelays.relayBusGeo.dispose();
      networkSpecs.axonNetwork.corridorRelays.relayRibbonGeo.dispose();
      networkSpecs.relayMaskTex.dispose();
      networkSpecs.relayNormalTex.dispose();
      networkSpecs.packetGeo.dispose();
      networkSpecs.sharedSmdGeo.dispose();
      networkSpecs.sharedBgaGeo.dispose();
      networkSpecs.beaconGeo.dispose();
    };
  }, [networkSpecs]);

  useEffect(() => {
    const syncAxonMatPalette = (mat: ShaderMaterial | null, p: ResolvedThemePalette) => {
      if (!mat) return;
      const u = mat.uniforms;
      u.uIsLight.value = p.isLight ? 1 : 0;
      u.uPrimary.value.set(p.primary);
      u.uSecondary.value.set(p.secondary);
      u.uTertiary.value.set(p.tertiary);
      u.uQuaternary.value.set(p.quaternary);
      u.uQuinary.value.set(p.quinary);
      u.uBoard.value.set(p.boardColor);
    };

    const syncPalette = () => {
      const p = getThemePaletteSnapshot();
      const isLightVal = p.isLight ? 1 : 0;
      const targetBlending = p.isLight ? NormalBlending : AdditiveBlending;
      const syncBlending = (mat: ShaderMaterial | MeshBasicMaterial | null) => {
        if (mat && mat.blending !== targetBlending) {
          mat.blending = targetBlending;
          mat.needsUpdate = true;
        }
      };

      syncAxonMatPalette(primarySheathMatRef.current, p);
      syncAxonMatPalette(primaryCoreMatRef.current, p);
      syncBlending(primaryCoreMatRef.current);
      for (let i = 0; i < collateralSheathMatRefs.current.length; i++) {
        syncAxonMatPalette(collateralSheathMatRefs.current[i], p);
        syncAxonMatPalette(collateralCoreMatRefs.current[i], p);
        syncBlending(collateralCoreMatRefs.current[i]);
      }

      if (stepRingMatRef.current) {
        const u = stepRingMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uSurface.value.set(p.surfaceColor);
        u.uBoard.value.set(p.boardColor);
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
        u.uQuaternary.value.set(p.quaternary);
        u.uQuinary.value.set(p.quinary);
      }

      if (packetMatRef.current) {
        const u = packetMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
        u.uQuaternary.value.set(p.quaternary);
        u.uQuinary.value.set(p.quinary);
        syncBlending(packetMatRef.current);
      }

      if (backplaneLinesMatRef.current) {
        const u = backplaneLinesMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
        u.uQuaternary.value.set(p.quaternary);
      }

      if (backplaneViaMatRef.current) {
        const u = backplaneViaMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
        u.uQuaternary.value.set(p.quaternary);
      }

      const syncRelayPkgTheme = (mat: ShaderMaterial | null) => {
        if (!mat) return;
        const u = mat.uniforms;
        u.uIsLight.value = isLightVal;
        u.uAccent.value.set(p.tertiary);
        u.uSecondary.value.set(p.primary);
        u.uSurface.value.set(p.surfaceColor);
        u.uBoard.value.set(p.boardColor);
        u.uPrimary.value.set(p.primary);
        u.uQuaternary.value.set(p.quaternary);
      };
      syncRelayPkgTheme(relayCoreMatRef.current);
      syncRelayPkgTheme(relayShellBackMatRef.current);
      syncRelayPkgTheme(relayShellFrontMatRef.current);

      const syncRelayDendriteTheme = (
        mat: ShaderMaterial | null,
        accentHex: string
      ) => {
        if (!mat) return;
        const u = mat.uniforms;
        u.uIsLight.value = isLightVal;
        u.uAccent.value.set(accentHex);
        u.uSecondary.value.set(p.tertiary);
        u.uPrimary.value.set(p.primary);
        u.uQuaternary.value.set(p.quaternary);
        u.uSurface.value.set(p.surfaceColor);
      };
      syncRelayDendriteTheme(relayBusMatRef.current, p.primary);
      syncRelayDendriteTheme(relayRibbonMatRef.current, p.quaternary);

      if (relaySmdMatRef.current) {
        const u = relaySmdMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uQuaternary.value.set(p.quaternary);
        u.uAccent.value.set(p.primary);
        u.uSecondary.value.set(p.tertiary);
      }

      if (beaconMatRef.current) {
        beaconMatRef.current.color.set(p.isLight ? p.secondary : p.quaternary);
        syncBlending(beaconMatRef.current);
      }

      invalidate();
    };

    syncPalette();
    return subscribeThemePalette(syncPalette);
  }, [invalidate]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const elapsed = reducedMotion ? 1.8 : state.clock.elapsedTime;
    const dive = getTransientDiveState();
    const anim = animStateRef.current;

    const targetReveal = Math.max(
      0,
      Math.min(1, (dive.continuousStop - 0.14) / 0.3)
    );
    const targetAxonInspect =
      inspectedPartRef.current?.partRole === "axon" ? 1 : 0;

    if (reducedMotion) {
      anim.globalBurstBoost = 0;
      anim.reveal = targetReveal;
      anim.axonInspectBoost = targetAxonInspect;
    } else {
      damp(anim, "globalBurstBoost", 0, 0.42, delta);
      damp(anim, "reveal", targetReveal, 0.14, delta);
      damp(anim, "axonInspectBoost", targetAxonInspect, 0.16, delta);
    }

    const reveal = anim.reveal;
    revealRef.current = reveal;

    if (rootNetworkGroupRef.current) {
      rootNetworkGroupRef.current.visible = reveal > 0.01;
    }
    if (reveal <= 0.01) return;

    const clock = sampleSymphonyClock();
    const scrollGlowBoost = dive.scrollVelocity + anim.axonInspectBoost * 1.6;
    const rmVal = reducedMotion ? 1 : 0;

    if (primarySheathMatRef.current) {
      primarySheathMatRef.current.uniforms.uTime.value = elapsed;
      primarySheathMatRef.current.uniforms.uReveal.value = reveal;
      primarySheathMatRef.current.uniforms.uReducedMotion.value = rmVal;
    }
    if (primaryCoreMatRef.current) {
      primaryCoreMatRef.current.uniforms.uTime.value = elapsed;
      primaryCoreMatRef.current.uniforms.uVelocity.value = scrollGlowBoost;
      primaryCoreMatRef.current.uniforms.uReveal.value =
        reveal * (1 + anim.axonInspectBoost * 0.45);
    }
    for (let i = 0; i < networkSpecs.axonNetwork.collateralAxons.length; i++) {
      const sheathMat = collateralSheathMatRefs.current[i];
      if (sheathMat) {
        sheathMat.uniforms.uTime.value = elapsed;
        sheathMat.uniforms.uReveal.value = reveal;
        sheathMat.uniforms.uReducedMotion.value = rmVal;
      }
      const coreMat = collateralCoreMatRefs.current[i];
      if (coreMat) {
        coreMat.uniforms.uTime.value = elapsed;
        coreMat.uniforms.uVelocity.value = dive.scrollVelocity;
        coreMat.uniforms.uReveal.value = reveal;
      }
    }

    if (stepRingMatRef.current) {
      const u = stepRingMatRef.current.uniforms;
      u.uTime.value = elapsed;
      u.uReveal.value = reveal;
      u.uReducedMotion.value = rmVal;
      u.uVoiceGlide.value.set(
        clock.voices.backbone.glideT,
        clock.voices.collateralA.glideT,
        clock.voices.collateralB.glideT
      );
      u.uVoiceFlash.value.set(
        reducedMotion ? 0.25 : clock.voices.backbone.arrivalFlash,
        reducedMotion ? 0.25 : clock.voices.collateralA.arrivalFlash,
        reducedMotion ? 0.25 : clock.voices.collateralB.arrivalFlash
      );
    }

    if (packetMatRef.current) {
      const u = packetMatRef.current.uniforms;
      u.uBurstBoost.value = anim.globalBurstBoost;
      u.uBurstRegion.value = anim.lastBurstRegionIdx;
      u.uReveal.value = reveal;
    }
    if (backplaneLinesMatRef.current) {
      backplaneLinesMatRef.current.uniforms.uTime.value = elapsed;
      backplaneLinesMatRef.current.uniforms.uBarPos.value = reducedMotion
        ? 0.25
        : clock.barPos;
      backplaneLinesMatRef.current.uniforms.uReveal.value = reveal;
    }
    if (backplaneViaMatRef.current) {
      backplaneViaMatRef.current.uniforms.uTime.value = elapsed;
      backplaneViaMatRef.current.uniforms.uBarPos.value = reducedMotion
        ? 0.25
        : clock.barPos;
      backplaneViaMatRef.current.uniforms.uPixelRatio.value = state.viewport.dpr;
      backplaneViaMatRef.current.uniforms.uReveal.value = reveal;
    }

    const dVoice = clock.voices.dendrite;
    const relayVoiceEnergy =
      dVoice.currentNote.velocity > 0.01
        ? 0.45 + 0.55 * dVoice.currentNote.velocity
        : 0.24;
    const tickRelayPkg = (mat: ShaderMaterial | null) => {
      if (!mat) return;
      const u = mat.uniforms;
      u.uTime.value = elapsed;
      u.uReveal.value = reveal;
      u.uNodeReveal.value = 1;
      u.uReducedMotion.value = rmVal;
      u.uVoiceEnergy.value = relayVoiceEnergy;
    };
    tickRelayPkg(relayCoreMatRef.current);
    tickRelayPkg(relayShellBackMatRef.current);
    tickRelayPkg(relayShellFrontMatRef.current);

    const tickRelayDendrite = (mat: ShaderMaterial | null) => {
      if (!mat) return;
      const u = mat.uniforms;
      u.uTime.value = elapsed;
      u.uReveal.value = reveal;
      u.uNodeReveal.value = 1;
      u.uReducedMotion.value = rmVal;
      u.uStepsPerLink.value = dVoice.stepsPerLink;
      u.uStepFrac.value = reducedMotion ? 0.5 : dVoice.glideT;
      u.uStepArrival.value = reducedMotion ? 0.25 : dVoice.arrivalFlash;
      u.uVoiceEnergy.value = relayVoiceEnergy;
    };
    tickRelayDendrite(relayBusMatRef.current);
    tickRelayDendrite(relayRibbonMatRef.current);

    if (relaySmdMatRef.current) {
      const u = relaySmdMatRef.current.uniforms;
      u.uTime.value = elapsed;
      u.uReveal.value = reveal;
      u.uNodeReveal.value = 1;
      u.uReducedMotion.value = rmVal;
    }
    if (beaconMatRef.current) {
      beaconMatRef.current.opacity = 0.28 * reveal;
    }

    const packetMesh = packetInstRef.current;
    const slotCount = activeSlotCountRef.current;
    const slots = activeSlotsRef.current;
    if (packetMesh && !reducedMotion && slotCount > 0) {
      const velocityAttr = packetMesh.geometry.getAttribute(
        "aNoteVelocity"
      ) as InstancedBufferAttribute;
      const velArr = velocityAttr.array as Float32Array;

      for (let i = 0; i < slotCount; i++) {
        const slot = slots[i];
        const voice = clock.voices[slot.voiceTier];
        const pat = voice.pattern;
        const patIdx =
          (((voice.tickInt - slot.stepIndex) % pat.length) + pat.length) %
          pat.length;
        const note = pat[patIdx];
        const vel = note ? note.velocity : 0;
        velArr[i] = vel;

        if (vel <= 0.01) {
          TMP_SCALE.set(0, 0, 0);
          TMP_MAT.compose(TMP_POS.set(0, 0, 0), TMP_QUAT.identity(), TMP_SCALE);
        } else {
          const u = Math.max(
            0,
            Math.min(
              1,
              slot.uStart +
                ((slot.stepIndex + voice.glideT) / slot.stepsPerLink) *
                  (slot.uEnd - slot.uStart)
            )
          );
          slot.curve.getPointAt(u, TMP_POS);
          slot.curve.getTangentAt(u, TMP_TANGENT).normalize();
          TMP_QUAT.setFromUnitVectors(AXIS_Y, TMP_TANGENT);
          const radScale = 0.78 + 0.42 * vel;
          const lenScale = 0.72 + 0.52 * Math.min(1.7, note.gate);
          TMP_SCALE.set(radScale, lenScale, radScale);
          TMP_MAT.compose(TMP_POS, TMP_QUAT, TMP_SCALE);
        }
        packetMesh.setMatrixAt(i, TMP_MAT);
      }
      packetMesh.instanceMatrix.needsUpdate = true;
      velocityAttr.needsUpdate = true;
    }
  });

  const handleBurstFired = useCallback((regionIdx: number) => {
    animStateRef.current.lastBurstRegionIdx = regionIdx;
    animStateRef.current.globalBurstBoost = 1.0;
    triggerQuantizedChipFlourish(regionIdx);
  }, []);

  return (
    <group
      ref={rootNetworkGroupRef}
      visible={false}
      name="subcortical-silicon-neuron-network"
    >
      {/* Bucket 4 (renderOrder={5}): Distant Synaptic Beacon Glows at the 6 Stop Coordinates */}
      <instancedMesh
        ref={beaconInstRef}
        args={[networkSpecs.beaconGeo, undefined, BRAIN_REGIONS.length]}
        frustumCulled={false}
        renderOrder={5}
      >
        <meshBasicMaterial
          ref={beaconMatRef}
          color={
            networkSpecs.initialIsLight
              ? networkSpecs.initialSecondaryHex
              : networkSpecs.initialQuaternaryHex
          }
          transparent
          opacity={0.28}
          blending={networkSpecs.initialIsLight ? NormalBlending : AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Lazy-Streamed High-Craft Hardware-Neuron Assemblies */}
      {loadedBundles.map((bundle) =>
        bundle ? (
          <StopNeuronAssembly
            key={bundle.regionId}
            bundle={bundle}
            sharedSmdGeo={networkSpecs.sharedSmdGeo}
            sharedBgaGeo={networkSpecs.sharedBgaGeo}
            reducedMotion={reducedMotion}
            isMobile={isMobile}
            previewRegionRef={previewRegionRef}
            revealRef={revealRef}
            inspectedPart={inspectedPart}
            hoveredSubModule={hoveredSubModule}
            stageMode={stageMode}
            pulseBurst={pulseBurst}
            onBurstFired={handleBurstFired}
          />
        ) : null
      )}

      {/* Primary Multi-Core Optical Conduit (Bucket 1 Inner Cores + Bucket 3 Smoked-Glass Sheath) */}
      <mesh
        geometry={networkSpecs.axonNetwork.primaryInnerCoresGeo}
        renderOrder={1}
      >
        <shaderMaterial
          ref={primaryCoreMatRef}
          args={[networkSpecs.primaryCoreShader]}
        />
      </mesh>
      <mesh
        geometry={networkSpecs.axonNetwork.primaryAxonTube}
        renderOrder={3}
      >
        <shaderMaterial
          ref={primarySheathMatRef}
          args={[networkSpecs.primarySheathShader]}
        />
      </mesh>

      {/* Bilateral Express Multi-Core Optical Conduits */}
      {networkSpecs.axonNetwork.collateralAxons.map((col, idx) => (
        <group key={col.id}>
          <mesh geometry={col.innerCoreGeo} renderOrder={1}>
            <shaderMaterial
              ref={(el) => {
                collateralCoreMatRefs.current[idx] = el;
              }}
              args={[networkSpecs.collateralCoreShaders[idx]]}
            />
          </mesh>
          <mesh geometry={col.tubeGeo} renderOrder={3}>
            <shaderMaterial
              ref={(el) => {
                collateralSheathMatRefs.current[idx] = el;
              }}
              args={[networkSpecs.collateralSheathShaders[idx]]}
            />
          </mesh>
        </group>
      ))}

      {/* Bucket 1 (renderOrder={1}): Precision Machined Musical Step-Ring Coupler Stations */}
      <instancedMesh
        ref={stepRingInstRef}
        args={[
          networkSpecs.axonNetwork.stepRingGeo,
          undefined,
          MAX_STEP_RINGS,
        ]}
        frustumCulled={false}
        renderOrder={1}
      >
        <shaderMaterial
          ref={stepRingMatRef}
          args={[networkSpecs.stepRingShader]}
        />
      </instancedMesh>

      {/* Bucket 4 (renderOrder={4}): Instanced Comet-Tailed Photon Soliton Pulses */}
      <instancedMesh
        ref={packetInstRef}
        args={[networkSpecs.packetGeo, undefined, MAX_PACKET_SLOTS]}
        frustumCulled={false}
        renderOrder={4}
      >
        <shaderMaterial ref={packetMatRef} args={[networkSpecs.packetShader]} />
      </instancedMesh>

      {/* Sloped Motherboard & Flanking Mezzanine Trace Walls: Bucket 0 Traces + Bucket 1 Vias */}
      <lineSegments
        geometry={networkSpecs.axonNetwork.ambientLinesGeo}
        renderOrder={0}
      >
        <shaderMaterial
          ref={backplaneLinesMatRef}
          args={[networkSpecs.backplaneLinesShader]}
        />
      </lineSegments>
      <points
        geometry={networkSpecs.axonNetwork.ambientNodesGeo}
        renderOrder={1}
      >
        <shaderMaterial
          ref={backplaneViaMatRef}
          args={[networkSpecs.backplaneViaShader]}
        />
      </points>

      {/* Mid-Corridor Silicon Bus-Repeater / VRM / Clock-Distribution Relay Assemblies */}
      <mesh
        geometry={networkSpecs.axonNetwork.corridorRelays.relayCoreGeo}
        renderOrder={0}
      >
        <shaderMaterial ref={relayCoreMatRef} args={[networkSpecs.relayCoreShader]} />
      </mesh>
      <mesh
        geometry={networkSpecs.axonNetwork.corridorRelays.relayBusGeo}
        renderOrder={0}
      >
        <shaderMaterial ref={relayBusMatRef} args={[networkSpecs.relayBusShader]} />
      </mesh>
      <mesh
        geometry={networkSpecs.axonNetwork.corridorRelays.relayShellGeo}
        renderOrder={2}
      >
        <shaderMaterial
          ref={relayShellBackMatRef}
          args={[networkSpecs.relayShellBackShader]}
        />
      </mesh>
      <mesh
        geometry={networkSpecs.axonNetwork.corridorRelays.relayShellGeo}
        renderOrder={3}
      >
        <shaderMaterial
          ref={relayShellFrontMatRef}
          args={[networkSpecs.relayShellFrontShader]}
        />
      </mesh>
      <mesh
        geometry={networkSpecs.axonNetwork.corridorRelays.relayRibbonGeo}
        renderOrder={3}
      >
        <shaderMaterial
          ref={relayRibbonMatRef}
          args={[networkSpecs.relayRibbonShader]}
        />
      </mesh>
      {networkSpecs.axonNetwork.corridorRelays.relaySmdMatrices.length > 0 && (
        <instancedMesh
          ref={relaySmdInstRef}
          args={[
            networkSpecs.sharedSmdGeo,
            undefined,
            networkSpecs.axonNetwork.corridorRelays.relaySmdMatrices.length,
          ]}
          frustumCulled={false}
          renderOrder={3}
        >
          <shaderMaterial ref={relaySmdMatRef} args={[networkSpecs.relaySmdShader]} />
        </instancedMesh>
      )}
    </group>
  );
}
