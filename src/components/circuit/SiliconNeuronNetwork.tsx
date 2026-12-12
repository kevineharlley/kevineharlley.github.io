"use client";

// ── SiliconNeuronNetwork: Scroll-Horizon Progressive Hardware-Neuron Streamer ─
// Named `three` imports only. Zero dynamic PointLights; 100% React 19 Compiler
// safe. Loads ZERO interior stop chunks or neuron textures at scrollY = 0, then
// dynamically imports stop01..stop08 + lazy WebP die-shot maps as scroll approaches.

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { damp } from "maath/easing";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AdditiveBlending,
  BoxGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LineBasicMaterial,
  LinearSRGBColorSpace,
  Matrix4,
  MeshBasicMaterial,
  OctahedronGeometry,
  PointsMaterial,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  TextureLoader,
  Vector3,
} from "three";
import { BRAIN_REGION_BY_ID, BRAIN_REGIONS } from "@/data/profile";
import type {
  BrainRegionId,
  NeuralPartRole,
  NeuronTextureFamily,
} from "@/data/types";
import {
  getTransientDiveState,
  setHoveredHardwareCallout,
  subscribeTransientDive,
  triggerHardwarePulseBurst,
  useBrainDiveUi,
  type InspectedSchematicPart,
  type PulseBurstPayload,
} from "@/lib/brainDiveStore";
import {
  getThemePaletteSnapshot,
  subscribeThemePalette,
} from "@/lib/themeMotionStore";
import { createPlaceholderTexture } from "./brainShaders";
import type { BuiltStopNeuronData } from "./neurons/neuronParts";
import { buildBrainAxonNetwork } from "./neurons/splinePath";
import {
  createActionPotentialPacketShaderParams,
  createAxonCoreShaderParams,
  createDendriteTraceShaderParams,
  createHbmStackShaderParams,
  createMicroHardwareShaderParams,
  createOpticalMyelinShaderParams,
  createSiliconSomaShaderParams,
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

const STOP_LOADERS: ReadonlyArray<() => Promise<{ buildStopNeuron: () => BuiltStopNeuronData }>> = [
  () => import("./neurons/stop01About"),
  () => import("./neurons/stop02Experience"),
  () => import("./neurons/stop03Competencies"),
  () => import("./neurons/stop04Skills"),
  () => import("./neurons/stop05Portfolio"),
  () => import("./neurons/stop06Education"),
  () => import("./neurons/stop07Leadership"),
  () => import("./neurons/stop08Contact"),
];

function resolveRegionHex(
  accent: "primary" | "secondary" | "tertiary" | "quaternary" | "quinary",
  palette: ResolvedThemePalette
): string {
  return palette[accent];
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
  pulseBurst,
  onBurstFired,
}: StopNeuronAssemblyProps) {
  const { invalidate } = useThree();
  const groupRef = useRef<Group>(null);
  const smdInstRef = useRef<InstancedMesh>(null);
  const bgaInstRef = useRef<InstancedMesh>(null);

  const somaMatRef = useRef<ShaderMaterial>(null);
  const memoryMatRef = useRef<ShaderMaterial>(null);
  const dendriteMatRef = useRef<ShaderMaterial>(null);
  const smdMatRef = useRef<ShaderMaterial>(null);
  const bgaMatRef = useRef<ShaderMaterial>(null);
  const haloMatRef = useRef<ShaderMaterial>(null);

  const hoveredRoleRef = useRef<NeuralPartRole | null>(null);
  const inspectedPartRef = useRef<InspectedSchematicPart | null>(inspectedPart);
  const lastHandledBurstCountRef = useRef<number | null>(null);
  const animRef = useRef({
    nodeReveal: 0,
    somaHover: 0,
    memoryHover: 0,
    dendriteHover: 0,
    axonHover: 0,
    burst: 0,
  });

  const regionMeta = BRAIN_REGIONS[bundle.regionIdx];

  const shaderBundle = useMemo(() => {
    const p = getThemePaletteSnapshot();
    const accentHex = resolveRegionHex(regionMeta.accent, p);
    const secondaryHex =
      regionMeta.accent === "quaternary" ? p.quinary : p.quaternary;

    return {
      somaShader: createSiliconSomaShaderParams({
        maskMap: bundle.maskTex,
        normalMap: bundle.normalTex,
        accentHex,
        secondaryHex,
        palette: p,
      }),
      memoryShader: createHbmStackShaderParams({
        maskMap: bundle.maskTex,
        normalMap: bundle.normalTex,
        accentHex,
        secondaryHex,
        palette: p,
      }),
      dendriteShader: createDendriteTraceShaderParams({
        accentHex,
        primaryHex: p.primary,
        palette: p,
      }),
      smdShader: createMicroHardwareShaderParams("smd", p),
      bgaShader: createMicroHardwareShaderParams("bga", p),
      haloShader: createSynapticHaloPointShaderParams({
        accentHex,
        palette: p,
      }),
    };
  }, [bundle.maskTex, bundle.normalTex, regionMeta.accent]);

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
      bundle.data.somaGeo.dispose();
      bundle.data.memoryGeo.dispose();
      bundle.data.dendriteGeo.dispose();
      bundle.data.haloPointsGeo.dispose();
    };
  }, [bundle.data]);

  // Live CSS Theme Uniform Sync
  useEffect(() => {
    const syncTheme = () => {
      const p = getThemePaletteSnapshot();
      const isLightVal = p.isLight ? 1 : 0;
      const accentHex = resolveRegionHex(regionMeta.accent, p);
      const secHex = regionMeta.accent === "quaternary" ? p.quinary : p.quaternary;

      if (somaMatRef.current) {
        const u = somaMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uAccent.value.set(accentHex);
        u.uSecondary.value.set(secHex);
        u.uSurface.value.set(p.surfaceColor);
        u.uBoard.value.set(p.boardColor);
        u.uPrimary.value.set(p.primary);
      }
      if (memoryMatRef.current) {
        const u = memoryMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uAccent.value.set(accentHex);
        u.uSecondary.value.set(secHex);
        u.uSurface.value.set(p.surfaceColor);
      }
      if (dendriteMatRef.current) {
        const u = dendriteMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uAccent.value.set(accentHex);
        u.uPrimary.value.set(p.primary);
        u.uSurface.value.set(p.surfaceColor);
      }
      if (smdMatRef.current) {
        smdMatRef.current.uniforms.uIsLight.value = isLightVal;
        smdMatRef.current.uniforms.uPrimary.value.set(p.primary);
        smdMatRef.current.uniforms.uQuaternary.value.set(p.quaternary);
      }
      if (bgaMatRef.current) {
        bgaMatRef.current.uniforms.uIsLight.value = isLightVal;
        bgaMatRef.current.uniforms.uPrimary.value.set(p.primary);
        bgaMatRef.current.uniforms.uQuaternary.value.set(p.quaternary);
      }
      if (haloMatRef.current) {
        haloMatRef.current.uniforms.uIsLight.value = isLightVal;
        haloMatRef.current.uniforms.uAccent.value.set(accentHex);
        haloMatRef.current.uniforms.uQuaternary.value.set(p.quaternary);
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

  // Per-frame proximity culling + smooth node reveal + uniform ticks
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
    const inWindow = globalReveal > 0.01 && distFromFocus <= (isMobile ? 1.75 : 2.15);
    if (!inWindow && hoveredRoleRef.current !== null) {
      hoveredRoleRef.current = null;
    }

    const inspected = inspectedPartRef.current;
    const activeRole: NeuralPartRole | null =
      hoveredRoleRef.current ??
      (inspected?.regionId === bundle.regionId ? inspected.partRole : null);

    const anim = animRef.current;
    const targetNodeReveal = inWindow ? 1 : 0;

    if (reducedMotion) {
      anim.nodeReveal = targetNodeReveal;
      anim.somaHover = activeRole === "soma" ? 1 : 0;
      anim.memoryHover = activeRole === "memory" ? 1 : 0;
      anim.dendriteHover = activeRole === "dendrite" ? 1 : 0;
      anim.axonHover = activeRole === "axon" ? 1 : 0;
      anim.burst = 0;
    } else {
      damp(anim, "nodeReveal", targetNodeReveal, 0.16, delta);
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

    if (somaMatRef.current) {
      const u = somaMatRef.current.uniforms;
      u.uTime.value = elapsed;
      u.uHover.value = anim.somaHover;
      u.uBurst.value = anim.burst;
      u.uFocus.value = isFocused + anim.axonHover * 1.2;
      u.uReveal.value = globalReveal;
      u.uNodeReveal.value = anim.nodeReveal;
    }
    if (memoryMatRef.current) {
      const u = memoryMatRef.current.uniforms;
      u.uTime.value = elapsed;
      u.uHover.value = anim.memoryHover;
      u.uBurst.value = anim.burst;
      u.uReveal.value = globalReveal;
      u.uNodeReveal.value = anim.nodeReveal;
    }
    if (dendriteMatRef.current) {
      const u = dendriteMatRef.current.uniforms;
      u.uTime.value = elapsed;
      u.uHover.value = anim.dendriteHover;
      u.uBurst.value = anim.burst;
      u.uReveal.value = globalReveal;
      u.uNodeReveal.value = anim.nodeReveal;
    }
    if (smdMatRef.current) {
      smdMatRef.current.uniforms.uReveal.value = globalReveal;
      smdMatRef.current.uniforms.uNodeReveal.value = anim.nodeReveal;
    }
    if (bgaMatRef.current) {
      bgaMatRef.current.uniforms.uReveal.value = globalReveal;
      bgaMatRef.current.uniforms.uNodeReveal.value = anim.nodeReveal;
    }
    if (haloMatRef.current) {
      const u = haloMatRef.current.uniforms;
      u.uTime.value = elapsed;
      u.uPixelRatio.value = state.viewport.dpr * (1 + anim.axonHover * 0.65);
      u.uReveal.value = globalReveal * (1 + anim.axonHover * 0.55);
      u.uNodeReveal.value = anim.nodeReveal;
    }
  });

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
      setHoveredHardwareCallout({
        regionId: bundle.regionId,
        callout,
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
    animRef.current.burst = 1.0;
    onBurstFired(bundle.regionIdx);
    lastHandledBurstCountRef.current = (pulseBurst?.count ?? 0) + 1;
    triggerHardwarePulseBurst(bundle.regionId);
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
      <mesh
        geometry={bundle.data.somaGeo}
        onPointerMove={handlePointer("soma")}
        onPointerOut={handleOut("soma")}
        onClick={handleClick}
      >
        <shaderMaterial ref={somaMatRef} args={[shaderBundle.somaShader]} />
      </mesh>

      <mesh
        geometry={bundle.data.memoryGeo}
        onPointerMove={handlePointer("memory")}
        onPointerOut={handleOut("memory")}
        onClick={handleClick}
      >
        <shaderMaterial ref={memoryMatRef} args={[shaderBundle.memoryShader]} />
      </mesh>

      <mesh
        geometry={bundle.data.dendriteGeo}
        onPointerMove={handlePointer("dendrite")}
        onPointerOut={handleOut("dendrite")}
        onClick={handleClick}
      >
        <shaderMaterial
          ref={dendriteMatRef}
          args={[shaderBundle.dendriteShader]}
        />
      </mesh>

      {bundle.data.smdMatrices.length > 0 && (
        <instancedMesh
          ref={smdInstRef}
          args={[sharedSmdGeo, undefined, bundle.data.smdMatrices.length]}
          frustumCulled={false}
        >
          <shaderMaterial ref={smdMatRef} args={[shaderBundle.smdShader]} />
        </instancedMesh>
      )}

      {bundle.data.bgaMatrices.length > 0 && (
        <instancedMesh
          ref={bgaInstRef}
          args={[sharedBgaGeo, undefined, bundle.data.bgaMatrices.length]}
          frustumCulled={false}
        >
          <shaderMaterial ref={bgaMatRef} args={[shaderBundle.bgaShader]} />
        </instancedMesh>
      )}

      <points geometry={bundle.data.haloPointsGeo} renderOrder={4}>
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
  const primaryAxonMatRef = useRef<ShaderMaterial>(null);
  const collateralMatRefs = useRef<(ShaderMaterial | null)[]>([]);
  const myelinMatRef = useRef<ShaderMaterial>(null);
  const packetMatRef = useRef<ShaderMaterial>(null);
  const ambientPointsMatRef = useRef<PointsMaterial>(null);
  const ambientLinesMatRef = useRef<LineBasicMaterial>(null);
  const beaconMatRef = useRef<MeshBasicMaterial>(null);

  const myelinInstRef = useRef<InstancedMesh>(null);
  const packetInstRef = useRef<InstancedMesh>(null);
  const beaconInstRef = useRef<InstancedMesh>(null);

  const { inspectedPart, pulseBurst } = useBrainDiveUi();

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

    const primaryAxonShader = createAxonCoreShaderParams(initialPalette);
    const collateralShaders = axonNetwork.collateralAxons.map(() =>
      createAxonCoreShaderParams(initialPalette)
    );
    const myelinShader = createOpticalMyelinShaderParams(initialPalette);

    const packetGeo = new OctahedronGeometry(0.036, 0);
    packetGeo.scale(0.8, 2.2, 0.8);
    const packetCount = axonNetwork.packetPaths.length;
    const pktAccents = new Float32Array(packetCount);
    const pktRegions = new Float32Array(packetCount);
    for (let i = 0; i < packetCount; i++) {
      pktAccents[i] = axonNetwork.packetPaths[i].accentIndex;
      pktRegions[i] = axonNetwork.packetPaths[i].regionIndex;
    }
    packetGeo.setAttribute(
      "aAccentIndex",
      new InstancedBufferAttribute(pktAccents, 1)
    );
    packetGeo.setAttribute(
      "aRegionIndex",
      new InstancedBufferAttribute(pktRegions, 1)
    );
    const packetShader = createActionPotentialPacketShaderParams(initialPalette);

    const sharedSmdGeo = new BoxGeometry(0.024, 0.012, 0.014);
    const sharedBgaGeo = new SphereGeometry(0.012, 10, 8);
    const beaconGeo = new SphereGeometry(0.09, 12, 10);

    return {
      initialQuaternaryHex: initialPalette.quaternary,
      initialSecondaryHex: initialPalette.secondary,
      initialQuinaryHex: initialPalette.quinary,
      axonNetwork,
      primaryAxonShader,
      collateralShaders,
      myelinShader,
      packetGeo,
      packetShader,
      sharedSmdGeo,
      sharedBgaGeo,
      beaconGeo,
    };
  }, [isMobile]);

  // Progressive Scroll-Horizon Streamer (0 interior stops fetched at scrollY = 0!)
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
        STOP_LOADERS[idx](),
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

  useEffect(() => {
    const myelinMesh = myelinInstRef.current;
    if (myelinMesh) {
      const transforms = networkSpecs.axonNetwork.myelinTransforms;
      for (let i = 0; i < transforms.length; i++) {
        myelinMesh.setMatrixAt(i, transforms[i]);
      }
      myelinMesh.instanceMatrix.needsUpdate = true;
    }

    const packetMesh = packetInstRef.current;
    if (packetMesh) {
      const paths = networkSpecs.axonNetwork.packetPaths;
      for (let i = 0; i < paths.length; i++) {
        const p = paths[i];
        p.curve.getPointAt(p.phase, TMP_POS);
        p.curve.getTangentAt(p.phase, TMP_TANGENT).normalize();
        TMP_QUAT.setFromUnitVectors(AXIS_Y, TMP_TANGENT);
        TMP_MAT.compose(TMP_POS, TMP_QUAT, TMP_SCALE);
        packetMesh.setMatrixAt(i, TMP_MAT);
      }
      packetMesh.instanceMatrix.needsUpdate = true;
    }

    const beaconMesh = beaconInstRef.current;
    if (beaconMesh) {
      const bMats = networkSpecs.axonNetwork.beaconMatrices;
      for (let i = 0; i < bMats.length; i++) {
        beaconMesh.setMatrixAt(i, bMats[i]);
      }
      beaconMesh.instanceMatrix.needsUpdate = true;
    }

    invalidate();
  }, [invalidate, networkSpecs]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
      networkSpecs.axonNetwork.primaryAxonTube.dispose();
      for (const col of networkSpecs.axonNetwork.collateralAxons) {
        col.tubeGeo.dispose();
      }
      networkSpecs.axonNetwork.myelinGeo.dispose();
      networkSpecs.axonNetwork.ambientNodesGeo.dispose();
      networkSpecs.axonNetwork.ambientLinesGeo.dispose();
      networkSpecs.packetGeo.dispose();
      networkSpecs.sharedSmdGeo.dispose();
      networkSpecs.sharedBgaGeo.dispose();
      networkSpecs.beaconGeo.dispose();
    };
  }, [networkSpecs]);

  useEffect(() => {
    const syncPalette = () => {
      const p = getThemePaletteSnapshot();
      const isLightVal = p.isLight ? 1 : 0;

      const primaryAxon = primaryAxonMatRef.current;
      if (primaryAxon) {
        primaryAxon.uniforms.uIsLight.value = isLightVal;
        primaryAxon.uniforms.uPrimary.value.set(p.primary);
        primaryAxon.uniforms.uSecondary.value.set(p.secondary);
        primaryAxon.uniforms.uTertiary.value.set(p.tertiary);
        primaryAxon.uniforms.uQuaternary.value.set(p.quaternary);
        primaryAxon.uniforms.uQuinary.value.set(p.quinary);
      }

      for (let i = 0; i < collateralMatRefs.current.length; i++) {
        const colMat = collateralMatRefs.current[i];
        if (!colMat) continue;
        colMat.uniforms.uIsLight.value = isLightVal;
        colMat.uniforms.uPrimary.value.set(p.primary);
        colMat.uniforms.uSecondary.value.set(p.secondary);
        colMat.uniforms.uTertiary.value.set(p.tertiary);
        colMat.uniforms.uQuaternary.value.set(p.quaternary);
        colMat.uniforms.uQuinary.value.set(p.quinary);
      }

      if (myelinMatRef.current) {
        myelinMatRef.current.uniforms.uIsLight.value = isLightVal;
        myelinMatRef.current.uniforms.uQuaternary.value.set(p.quaternary);
        myelinMatRef.current.uniforms.uSecondary.value.set(p.secondary);
        myelinMatRef.current.uniforms.uBoard.value.set(p.boardColor);
      }

      if (packetMatRef.current) {
        packetMatRef.current.uniforms.uIsLight.value = isLightVal;
        packetMatRef.current.uniforms.uPrimary.value.set(p.primary);
        packetMatRef.current.uniforms.uSecondary.value.set(p.secondary);
        packetMatRef.current.uniforms.uTertiary.value.set(p.tertiary);
        packetMatRef.current.uniforms.uQuaternary.value.set(p.quaternary);
        packetMatRef.current.uniforms.uQuinary.value.set(p.quinary);
      }

      if (ambientPointsMatRef.current) {
        ambientPointsMatRef.current.color.set(p.quaternary);
      }
      if (ambientLinesMatRef.current) {
        ambientLinesMatRef.current.color.set(p.secondary);
      }
      if (beaconMatRef.current) {
        beaconMatRef.current.color.set(p.quaternary);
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

    if (primaryAxonMatRef.current) {
      primaryAxonMatRef.current.uniforms.uTime.value = elapsed;
      primaryAxonMatRef.current.uniforms.uVelocity.value =
        dive.scrollVelocity + anim.axonInspectBoost * 1.6;
      primaryAxonMatRef.current.uniforms.uReveal.value =
        reveal * (1 + anim.axonInspectBoost * 0.45);
    }
    for (let i = 0; i < networkSpecs.axonNetwork.collateralAxons.length; i++) {
      const colMat = collateralMatRefs.current[i];
      if (colMat) {
        colMat.uniforms.uTime.value = elapsed;
        colMat.uniforms.uVelocity.value = dive.scrollVelocity;
        colMat.uniforms.uReveal.value = reveal;
      }
    }
    if (myelinMatRef.current) {
      myelinMatRef.current.uniforms.uTime.value = elapsed;
      myelinMatRef.current.uniforms.uReveal.value = reveal;
    }
    if (packetMatRef.current) {
      packetMatRef.current.uniforms.uTime.value = elapsed;
      packetMatRef.current.uniforms.uVelocity.value = dive.scrollVelocity;
      packetMatRef.current.uniforms.uBurstBoost.value = anim.globalBurstBoost;
      packetMatRef.current.uniforms.uBurstRegion.value = anim.lastBurstRegionIdx;
      packetMatRef.current.uniforms.uReveal.value = reveal;
    }
    if (ambientPointsMatRef.current) {
      ambientPointsMatRef.current.opacity = 0.46 * reveal;
    }
    if (ambientLinesMatRef.current) {
      ambientLinesMatRef.current.opacity = 0.16 * reveal;
    }
    if (beaconMatRef.current) {
      beaconMatRef.current.opacity = 0.34 * reveal;
    }

    const packetMesh = packetInstRef.current;
    if (packetMesh && !reducedMotion) {
      const paths = networkSpecs.axonNetwork.packetPaths;
      const speedMul =
        1 + dive.scrollVelocity * 0.85 + anim.globalBurstBoost * 1.4;
      for (let i = 0; i < paths.length; i++) {
        const p = paths[i];
        const raw = (p.phase + elapsed * p.speed * speedMul) % 1;
        const u = p.dir > 0 ? raw : 1 - raw;
        p.curve.getPointAt(u, TMP_POS);
        p.curve.getTangentAt(u, TMP_TANGENT).normalize();
        TMP_QUAT.setFromUnitVectors(AXIS_Y, TMP_TANGENT);
        TMP_MAT.compose(TMP_POS, TMP_QUAT, TMP_SCALE);
        packetMesh.setMatrixAt(i, TMP_MAT);
      }
      packetMesh.instanceMatrix.needsUpdate = true;
    }
  });

  const handleBurstFired = useCallback((regionIdx: number) => {
    animStateRef.current.lastBurstRegionIdx = regionIdx;
    animStateRef.current.globalBurstBoost = 1.0;
  }, []);

  return (
    <group
      ref={rootNetworkGroupRef}
      visible={false}
      name="subcortical-silicon-neuron-network"
    >
      {/* Distant Synaptic Beacon Glows at the 8 Stop Coordinates */}
      <instancedMesh
        ref={beaconInstRef}
        args={[networkSpecs.beaconGeo, undefined, BRAIN_REGIONS.length]}
        frustumCulled={false}
        renderOrder={1}
      >
        <meshBasicMaterial
          ref={beaconMatRef}
          color={networkSpecs.initialQuaternaryHex}
          transparent
          opacity={0.34}
          blending={AdditiveBlending}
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
            pulseBurst={pulseBurst}
            onBurstFired={handleBurstFired}
          />
        ) : null
      )}

      {/* Primary 8-Stop Optical Axon Highway */}
      <mesh
        geometry={networkSpecs.axonNetwork.primaryAxonTube}
        renderOrder={2}
      >
        <shaderMaterial
          ref={primaryAxonMatRef}
          args={[networkSpecs.primaryAxonShader]}
        />
      </mesh>

      {/* Collateral Synaptic Fiber Bundles */}
      {networkSpecs.axonNetwork.collateralAxons.map((col, idx) => (
        <mesh key={col.id} geometry={col.tubeGeo} renderOrder={2}>
          <shaderMaterial
            ref={(el) => {
              collateralMatRefs.current[idx] = el;
            }}
            args={[networkSpecs.collateralShaders[idx]]}
          />
        </mesh>
      ))}

      {/* Segmented Translucent Myelin Sheaths */}
      {networkSpecs.axonNetwork.myelinTransforms.length > 0 && (
        <instancedMesh
          ref={myelinInstRef}
          args={[
            networkSpecs.axonNetwork.myelinGeo,
            undefined,
            networkSpecs.axonNetwork.myelinTransforms.length,
          ]}
          frustumCulled={false}
          renderOrder={3}
        >
          <shaderMaterial ref={myelinMatRef} args={[networkSpecs.myelinShader]} />
        </instancedMesh>
      )}

      {/* Instanced HDR Action-Potential Soliton Packets */}
      <instancedMesh
        ref={packetInstRef}
        args={[
          networkSpecs.packetGeo,
          undefined,
          networkSpecs.axonNetwork.packetPaths.length,
        ]}
        frustumCulled={false}
        renderOrder={4}
      >
        <shaderMaterial ref={packetMatRef} args={[networkSpecs.packetShader]} />
      </instancedMesh>

      {/* Ambient Sub-Cortical Constellation */}
      <lineSegments geometry={networkSpecs.axonNetwork.ambientLinesGeo}>
        <lineBasicMaterial
          ref={ambientLinesMatRef}
          color={networkSpecs.initialSecondaryHex}
          transparent
          opacity={0.16}
          toneMapped={false}
        />
      </lineSegments>
      <points geometry={networkSpecs.axonNetwork.ambientNodesGeo}>
        <pointsMaterial
          ref={ambientPointsMatRef}
          color={networkSpecs.initialQuaternaryHex}
          size={0.048}
          sizeAttenuation
          transparent
          opacity={0.46}
          toneMapped={false}
        />
      </points>
    </group>
  );
}
