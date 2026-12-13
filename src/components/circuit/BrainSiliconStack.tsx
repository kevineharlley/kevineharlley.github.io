"use client";

// ── Cybernetic Hybrid 3D Brain: Two-Pass Smoked-Quartz Cortex & Internal Arbor ─
// Named `three` imports only. Zero dynamic PointLights; 100% React 19 Compiler
// safe (imperative uniform updates happen strictly through material refs).

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { damp, damp3 } from "maath/easing";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LinearSRGBColorSpace,
  NormalBlending,
  ShaderMaterial,
  Texture,
  TextureLoader,
  Vector3,
} from "three";
import {
  BRAIN_MACRO_SCALE,
  CORE_SADDLE_Y,
  HERO_BASE_YAW,
  buildArmorMeshData,
  buildCerebellumMeshData,
  buildHemisphereMeshData,
  buildInternalNeuralArborMeshData,
  buildThalamusGemMeshData,
  buildVentralLightStringsMeshData,
  classifyCorticalDomain3D,
  evalMacroHemispherePoint,
  seededRandom,
  type InternalNeuralArborMeshData,
} from "./brainContours";
import {
  createCentralCoreShaderParams,
  createCerebellumCrystalShaderParams,
  createCloudConstellationPointShaderParams,
  createCorticalCrystalShaderParams,
  createCyberArmorShaderParams,
  createInternalNeuralArborShaderParams,
  createPlaceholderTexture,
  createThalamusInnerCoreShaderParams,
  createVentralLightStringShaderParams,
} from "./brainShaders";
import {
  getTransientDiveState,
  isProgrammaticScrollActive,
} from "@/lib/brainDiveStore";
import { sampleSymphonyClock } from "@/lib/symphonyStore";
import {
  getThemePaletteSnapshot,
  subscribeThemePalette,
} from "@/lib/themeMotionStore";
import {
  DOMAIN_INDEX_MAP,
  MACRO_TO_DEFAULT_REGION,
  type BrainDomainId,
  type BrainRegionId,
} from "./types";

const TMP_HIT = new Vector3();

function buildSparseGlintsGeometry(
  arbor: InternalNeuralArborMeshData
): BufferGeometry {
  const extCount = 96;
  const synCount = arbor.synapsePositions.length / 3;
  const total = extCount + synCount;

  const positions = new Float32Array(total * 3);
  const accents = new Float32Array(total);
  const domains = new Float32Array(total);
  const scales = new Float32Array(total);
  const coreProx = new Float32Array(total);
  const gyriPhase = new Float32Array(total);

  const pt: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < extCount; i++) {
    const isStringGlint = i >= 64;
    if (isStringGlint) {
      const ang = (seededRandom(i * 17.1) - 0.5) * Math.PI * 1.2;
      const r = 0.25 + seededRandom(i * 29.7) * 0.72;
      const px = Math.sin(ang) * r;
      const py = -1.05 - seededRandom(i * 53.3) * 2.25;
      const pz = 0.65 + Math.cos(ang) * r * 0.85;
      positions[i * 3] = px;
      positions[i * 3 + 1] = py;
      positions[i * 3 + 2] = pz;
      accents[i] = i % 2 === 0 ? 0 : 1;
      domains[i] = 4;
      coreProx[i] = 0.72;
    } else {
      const sign: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const theta = seededRandom(i * 19.3) * Math.PI * 2;
      const phi = Math.acos(0.15 + seededRandom(i * 31.7) * 0.82);
      const ux = sign * Math.abs(Math.sin(phi) * Math.cos(theta));
      const uy = Math.cos(phi);
      const uz = Math.sin(phi) * Math.sin(theta);
      evalMacroHemispherePoint(ux, uy, uz, sign, pt);
      positions[i * 3] = pt[0] * 1.02;
      positions[i * 3 + 1] = pt[1] * 1.02;
      positions[i * 3 + 2] = pt[2] * 1.02;
      const dom = classifyCorticalDomain3D(pt[0], pt[1], pt[2]);
      accents[i] = i % 3 === 0 ? 1 : 0;
      domains[i] = DOMAIN_INDEX_MAP[dom];
      coreProx[i] = 0.45;
    }
    scales[i] = 0.85 + seededRandom(i * 41.9) * 0.55;
    gyriPhase[i] = seededRandom(i * 61.3);
  }

  // Merge internal neural arbor bifurcation synaptic nodes
  for (let i = 0; i < synCount; i++) {
    const outIdx = extCount + i;
    positions[outIdx * 3] = arbor.synapsePositions[i * 3];
    positions[outIdx * 3 + 1] = arbor.synapsePositions[i * 3 + 1];
    positions[outIdx * 3 + 2] = arbor.synapsePositions[i * 3 + 2];
    accents[outIdx] = arbor.synapseAccents[i];
    domains[outIdx] = arbor.synapseDomains[i];
    scales[outIdx] = 1.05;
    coreProx[outIdx] = 0.88;
    gyriPhase[outIdx] = arbor.synapsePhases[i];
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("aAccentIndex", new Float32BufferAttribute(accents, 1));
  geo.setAttribute("aDomainIndex", new Float32BufferAttribute(domains, 1));
  geo.setAttribute("aScale", new Float32BufferAttribute(scales, 1));
  geo.setAttribute("aCoreProximity", new Float32BufferAttribute(coreProx, 1));
  geo.setAttribute("aGyriPhase", new Float32BufferAttribute(gyriPhase, 1));
  return geo;
}

function buildBufferGeoFromHemisphere(sign: -1 | 1): BufferGeometry {
  const data = buildHemisphereMeshData(sign, 56);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(data.positions, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(data.normals, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(data.uvs, 2));
  geo.setAttribute("aSulcusDepth", new Float32BufferAttribute(data.sulcusDepths, 1));
  geo.setAttribute("aDomainIndex", new Float32BufferAttribute(data.domainIndices, 1));
  geo.setIndex(new BufferAttribute(data.indices, 1));
  return geo;
}

function buildBufferGeoFromCerebellum(): BufferGeometry {
  const data = buildCerebellumMeshData(20);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(data.positions, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(data.normals, 3));
  geo.setAttribute("aSulcusDepth", new Float32BufferAttribute(data.sulcusDepths, 1));
  geo.setIndex(new BufferAttribute(data.indices, 1));
  return geo;
}

function buildBufferGeoFromArmor(): BufferGeometry {
  const data = buildArmorMeshData();
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(data.positions, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(data.normals, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(data.uvs, 2));
  geo.setAttribute("aDomainIndex", new Float32BufferAttribute(data.domainIndices, 1));
  geo.setAttribute("aBevelMask", new Float32BufferAttribute(data.bevelMasks, 1));
  return geo;
}

function buildBufferGeoFromInternalArbor(): {
  arborGeo: BufferGeometry;
  arborData: InternalNeuralArborMeshData;
} {
  const arborData = buildInternalNeuralArborMeshData();
  const arborGeo = new BufferGeometry();
  arborGeo.setAttribute("position", new Float32BufferAttribute(arborData.positions, 3));
  arborGeo.setAttribute("normal", new Float32BufferAttribute(arborData.normals, 3));
  arborGeo.setAttribute("uv", new Float32BufferAttribute(arborData.uvs, 2));
  arborGeo.setAttribute("aDomainIndex", new Float32BufferAttribute(arborData.domainIndices, 1));
  arborGeo.setAttribute("aBranchHash", new Float32BufferAttribute(arborData.branchHashes, 1));
  return { arborGeo, arborData };
}

function buildBufferGeoFromThalamus(): {
  gemGeo: BufferGeometry;
  innerCoreGeo: BufferGeometry;
} {
  const data = buildThalamusGemMeshData(1.38);
  const gemGeo = new BufferGeometry();
  gemGeo.setAttribute("position", new Float32BufferAttribute(data.gemPositions, 3));
  gemGeo.setAttribute("normal", new Float32BufferAttribute(data.gemNormals, 3));

  const innerCoreGeo = new BufferGeometry();
  innerCoreGeo.setAttribute("position", new Float32BufferAttribute(data.innerPositions, 3));
  innerCoreGeo.setAttribute("normal", new Float32BufferAttribute(data.innerNormals, 3));
  return { gemGeo, innerCoreGeo };
}

function buildBufferGeoFromLightStrings(): BufferGeometry {
  const data = buildVentralLightStringsMeshData();
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(data.positions, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(data.normals, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(data.uvs, 2));
  geo.setAttribute("aStrandHash", new Float32BufferAttribute(data.strandHashes, 1));
  return geo;
}

// ── Component Props & Mount ────────────────────────────────────────────────

interface BrainSiliconStackProps {
  reducedMotion: boolean;
  activeDomainId: BrainDomainId | null;
  onDomainChange?: (domain: BrainDomainId | null) => void;
  onDomainSelect?: (domain: BrainDomainId, regionId?: BrainRegionId) => void;
  onReady?: () => void;
}

export function BrainSiliconStack({
  reducedMotion,
  activeDomainId,
  onDomainChange,
  onDomainSelect,
  onReady,
}: BrainSiliconStackProps) {
  const { gl, invalidate } = useThree();

  const rootGroupRef = useRef<Group>(null);
  const siliconBaseGroupRef = useRef<Group>(null);
  const coreCrystalRef = useRef<Group>(null);

  const leftCortexBackMatRef = useRef<ShaderMaterial>(null);
  const leftCortexFrontMatRef = useRef<ShaderMaterial>(null);
  const rightCortexBackMatRef = useRef<ShaderMaterial>(null);
  const rightCortexFrontMatRef = useRef<ShaderMaterial>(null);
  const cerebellumBackMatRef = useRef<ShaderMaterial>(null);
  const cerebellumFrontMatRef = useRef<ShaderMaterial>(null);
  const armorMatRef = useRef<ShaderMaterial>(null);
  const internalArborMatRef = useRef<ShaderMaterial>(null);
  const lightStringsMatRef = useRef<ShaderMaterial>(null);
  const centralCoreInnerMatRef = useRef<ShaderMaterial>(null);
  const centralCoreBackMatRef = useRef<ShaderMaterial>(null);
  const centralCoreFrontMatRef = useRef<ShaderMaterial>(null);
  const constellationPointMatRef = useRef<ShaderMaterial>(null);

  const pointerHoveredDomainRef = useRef<BrainDomainId | null>(null);
  const externalDomainRef = useRef<BrainDomainId | null>(activeDomainId);
  const pointerNdcRef = useRef({ x: 0, y: 0, active: false });
  const readyTimeRef = useRef(0);
  const dampedRotationRef = useRef(new Vector3(0, HERO_BASE_YAW, 0));
  const animStateRef = useRef({
    scroll: 0,
    diveFade: 0,
    hoverBoost: 0,
    cortexHover: 0,
    cerebellumHover: 0,
  });

  useEffect(() => {
    externalDomainRef.current = activeDomainId;
    invalidate();
  }, [activeDomainId, invalidate]);

  const sceneSpecs = useMemo(() => {
    const initialPalette = getThemePaletteSnapshot();
    const maskPlaceholder = createPlaceholderTexture(0, 0, 0, 255);
    const normalPlaceholder = createPlaceholderTexture(128, 128, 255, 255);

    const leftHemiGeo = buildBufferGeoFromHemisphere(-1);
    const rightHemiGeo = buildBufferGeoFromHemisphere(1);
    const leftCortexBackShader = createCorticalCrystalShaderParams({
      maskMap: maskPlaceholder,
      normalMap: normalPlaceholder,
      palette: initialPalette,
      pass: "back",
    });
    const leftCortexFrontShader = createCorticalCrystalShaderParams({
      maskMap: maskPlaceholder,
      normalMap: normalPlaceholder,
      palette: initialPalette,
      pass: "front",
    });
    const rightCortexBackShader = createCorticalCrystalShaderParams({
      maskMap: maskPlaceholder,
      normalMap: normalPlaceholder,
      palette: initialPalette,
      pass: "back",
    });
    const rightCortexFrontShader = createCorticalCrystalShaderParams({
      maskMap: maskPlaceholder,
      normalMap: normalPlaceholder,
      palette: initialPalette,
      pass: "front",
    });

    const armorGeo = buildBufferGeoFromArmor();
    const armorShader = createCyberArmorShaderParams({
      maskMap: maskPlaceholder,
      palette: initialPalette,
    });

    const cerebellumGeo = buildBufferGeoFromCerebellum();
    const cerebellumBackShader = createCerebellumCrystalShaderParams({
      palette: initialPalette,
      pass: "back",
    });
    const cerebellumFrontShader = createCerebellumCrystalShaderParams({
      palette: initialPalette,
      pass: "front",
    });

    const { arborGeo: internalArborGeo, arborData } =
      buildBufferGeoFromInternalArbor();
    const internalArborShader =
      createInternalNeuralArborShaderParams(initialPalette);

    const lightStringsGeo = buildBufferGeoFromLightStrings();
    const lightStringsShader =
      createVentralLightStringShaderParams(initialPalette);

    const { gemGeo: thalamusCrystalGeo, innerCoreGeo: thalamusInnerCoreGeo } =
      buildBufferGeoFromThalamus();
    const centralCoreInnerShaderParams =
      createThalamusInnerCoreShaderParams(initialPalette);
    const centralCoreBackShaderParams = createCentralCoreShaderParams(
      initialPalette,
      "back"
    );
    const centralCoreFrontShaderParams = createCentralCoreShaderParams(
      initialPalette,
      "front"
    );

    const constellationPointsGeo = buildSparseGlintsGeometry(arborData);
    const constellationPointShaderParams =
      createCloudConstellationPointShaderParams(initialPalette);

    return {
      maskPlaceholder,
      normalPlaceholder,
      leftHemiGeo,
      rightHemiGeo,
      leftCortexBackShader,
      leftCortexFrontShader,
      rightCortexBackShader,
      rightCortexFrontShader,
      armorGeo,
      armorShader,
      cerebellumGeo,
      cerebellumBackShader,
      cerebellumFrontShader,
      internalArborGeo,
      internalArborShader,
      lightStringsGeo,
      lightStringsShader,
      coreSaddleY: CORE_SADDLE_Y,
      thalamusCrystalGeo,
      thalamusInnerCoreGeo,
      centralCoreInnerShaderParams,
      centralCoreBackShaderParams,
      centralCoreFrontShaderParams,
      constellationPointsGeo,
      constellationPointShaderParams,
    };
  }, []);

  // Load baked cortical-masks.webp & cortical-normal.webp in parallel
  useEffect(() => {
    let cancelled = false;
    const loaded: Texture[] = [];
    const loader = new TextureLoader();
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());

    const loadTex = (url: string): Promise<Texture | null> =>
      new Promise((resolve) => {
        loader.load(
          url,
          (tex) => {
            if (cancelled) {
              tex.dispose();
              resolve(null);
              return;
            }
            tex.colorSpace = LinearSRGBColorSpace;
            tex.anisotropy = maxAniso;
            tex.needsUpdate = true;
            loaded.push(tex);
            resolve(tex);
          },
          undefined,
          () => resolve(null)
        );
      });

    Promise.all([
      loadTex("/brain/cortical-masks.webp"),
      loadTex("/brain/cortical-normal.webp"),
    ]).then(([maskTex, normalTex]) => {
      if (cancelled) return;
      if (maskTex) {
        for (const mat of [
          leftCortexBackMatRef.current,
          leftCortexFrontMatRef.current,
          rightCortexBackMatRef.current,
          rightCortexFrontMatRef.current,
          armorMatRef.current,
        ]) {
          if (mat?.uniforms.uMaskMap) {
            mat.uniforms.uMaskMap.value = maskTex;
          }
        }
      }
      if (normalTex) {
        for (const mat of [
          leftCortexBackMatRef.current,
          leftCortexFrontMatRef.current,
          rightCortexBackMatRef.current,
          rightCortexFrontMatRef.current,
        ]) {
          if (mat?.uniforms.uNormalMap) {
            mat.uniforms.uNormalMap.value = normalTex;
          }
        }
      }
      readyTimeRef.current = performance.now();
      invalidate();
      onReady?.();
    });

    return () => {
      cancelled = true;
      for (const tex of loaded) tex.dispose();
    };
  }, [gl, invalidate, onReady]);

  // Dispose geometries cleanly on unmount
  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
      sceneSpecs.maskPlaceholder.dispose();
      sceneSpecs.normalPlaceholder.dispose();
      sceneSpecs.leftHemiGeo.dispose();
      sceneSpecs.rightHemiGeo.dispose();
      sceneSpecs.armorGeo.dispose();
      sceneSpecs.cerebellumGeo.dispose();
      sceneSpecs.internalArborGeo.dispose();
      sceneSpecs.lightStringsGeo.dispose();
      sceneSpecs.thalamusCrystalGeo.dispose();
      sceneSpecs.thalamusInnerCoreGeo.dispose();
      sceneSpecs.constellationPointsGeo.dispose();
    };
  }, [sceneSpecs]);

  // Live CSS Theme Uniform Sync
  useEffect(() => {
    const syncUniforms = () => {
      const p = getThemePaletteSnapshot();
      const isLightVal = p.isLight ? 1 : 0;

      for (const mat of [
        leftCortexBackMatRef.current,
        leftCortexFrontMatRef.current,
        rightCortexBackMatRef.current,
        rightCortexFrontMatRef.current,
        armorMatRef.current,
      ]) {
        if (!mat) continue;
        const u = mat.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
        u.uQuaternary.value.set(p.quaternary);
      }

      for (const cMat of [
        cerebellumBackMatRef.current,
        cerebellumFrontMatRef.current,
      ]) {
        if (!cMat) continue;
        const u = cMat.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uQuaternary.value.set(p.quaternary);
      }

      const targetBlending = p.isLight ? NormalBlending : AdditiveBlending;
      for (const mat of [
        internalArborMatRef.current,
        lightStringsMatRef.current,
        constellationPointMatRef.current,
      ]) {
        if (!mat) continue;
        const u = mat.uniforms;
        u.uIsLight.value = isLightVal;
        if (u.uPrimary) u.uPrimary.value.set(p.primary);
        if (u.uSecondary) u.uSecondary.value.set(p.secondary);
        if (u.uTertiary) u.uTertiary.value.set(p.tertiary);
        if (u.uQuaternary) u.uQuaternary.value.set(p.quaternary);
        if (u.uQuinary) u.uQuinary.value.set(p.quinary);
        if (mat.blending !== targetBlending) {
          mat.blending = targetBlending;
          mat.needsUpdate = true;
        }
      }

      if (centralCoreInnerMatRef.current) {
        const u = centralCoreInnerMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uQuaternary.value.set(p.quaternary);
      }
      for (const coreMat of [
        centralCoreBackMatRef.current,
        centralCoreFrontMatRef.current,
      ]) {
        if (!coreMat) continue;
        const u = coreMat.uniforms;
        u.uIsLight.value = isLightVal;
        u.uSurface.value.set(p.surfaceColor);
        u.uBoard.value.set(p.boardColor);
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
        u.uQuaternary.value.set(p.quaternary);
        u.uQuinary.value.set(p.quinary);
      }

      invalidate();
    };

    syncUniforms();
    return subscribeThemePalette(syncUniforms);
  }, [invalidate]);

  // Pointer parallax listener
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      pointerNdcRef.current.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerNdcRef.current.y = -(e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      pointerNdcRef.current.active = true;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const elapsed = reducedMotion ? 2.1 : state.clock.elapsedTime;
    const dive = getTransientDiveState();

    const activeDomain = pointerHoveredDomainRef.current ?? externalDomainRef.current;
    const activeDomainIdx = activeDomain ? DOMAIN_INDEX_MAP[activeDomain] : -1;
    const targetScroll = dive.heroProgress;
    const targetDiveFade = Math.max(
      0,
      Math.min(1, (dive.continuousStop - 0.35) / 0.55)
    );

    if (reducedMotion) {
      animStateRef.current.scroll = targetScroll;
      animStateRef.current.diveFade = targetDiveFade;
      animStateRef.current.hoverBoost = activeDomain ? 1 : 0;
      animStateRef.current.cortexHover = activeDomain ? 1 : 0;
      animStateRef.current.cerebellumHover = activeDomain === "occipital" ? 1 : 0;
    } else {
      const a = animStateRef.current;
      const navFast = isProgrammaticScrollActive();
      damp(a, "scroll", targetScroll, navFast ? 0.045 : 0.16, delta);
      damp(a, "diveFade", targetDiveFade, navFast ? 0.045 : 0.18, delta);
      damp(a, "hoverBoost", activeDomain ? 1 : 0, 0.16, delta);
      damp(a, "cortexHover", activeDomain ? 1 : 0, 0.12, delta);
      damp(a, "cerebellumHover", activeDomain === "occipital" ? 1 : 0, 0.12, delta);
    }

    const s = animStateRef.current.scroll;
    const diveFade = animStateRef.current.diveFade;
    const dorsalVisible = diveFade < 0.95;
    const rmVal = reducedMotion ? 1 : 0;

    const idleSec =
      readyTimeRef.current > 0
        ? Math.max(0, (performance.now() - readyTimeRef.current) * 0.001)
        : 0;
    const idleRamp = Math.min(1, idleSec / 1.2);

    if (siliconBaseGroupRef.current) {
      siliconBaseGroupRef.current.visible = dorsalVisible;
      siliconBaseGroupRef.current.position.y = -s * 0.08;
    }
    if (coreCrystalRef.current) {
      coreCrystalRef.current.visible = dorsalVisible && diveFade < 0.94;
      if (!reducedMotion && dorsalVisible) {
        coreCrystalRef.current.position.y =
          sceneSpecs.coreSaddleY + Math.sin(idleSec * 2.2) * 0.008 * idleRamp;
      }
    }

    if (dorsalVisible) {
      const clock = sampleSymphonyClock();
      const colVoice = clock.voices.collateralA;
      const colFlash = reducedMotion ? 0 : colVoice.arrivalFlash;
      const colEnergy =
        colVoice.currentNote.velocity > 0.01
          ? 0.45 + 0.55 * colVoice.currentNote.velocity
          : 0.28;

      for (const mat of [
        leftCortexBackMatRef.current,
        leftCortexFrontMatRef.current,
        rightCortexBackMatRef.current,
        rightCortexFrontMatRef.current,
        armorMatRef.current,
      ]) {
        if (!mat) continue;
        mat.uniforms.uTime.value = elapsed;
        mat.uniforms.uHover.value = animStateRef.current.cortexHover;
        mat.uniforms.uActiveDomain.value = activeDomainIdx;
        mat.uniforms.uDiveFade.value = diveFade;
        mat.uniforms.uReducedMotion.value = rmVal;
      }

      if (internalArborMatRef.current) {
        const u = internalArborMatRef.current.uniforms;
        u.uTime.value = elapsed;
        u.uHover.value = animStateRef.current.cortexHover;
        u.uActiveDomain.value = activeDomainIdx;
        u.uDiveFade.value = diveFade;
        u.uReducedMotion.value = rmVal;
        u.uCollateralFlash.value = colFlash;
      }

      for (const cMat of [
        cerebellumBackMatRef.current,
        cerebellumFrontMatRef.current,
      ]) {
        if (!cMat) continue;
        const u = cMat.uniforms;
        u.uTime.value = elapsed;
        u.uHover.value = animStateRef.current.cerebellumHover;
        u.uDiveFade.value = diveFade;
        u.uReducedMotion.value = rmVal;
      }

      if (lightStringsMatRef.current) {
        const u = lightStringsMatRef.current.uniforms;
        u.uTime.value = elapsed;
        u.uDiveFade.value = diveFade;
        u.uReducedMotion.value = rmVal;
        u.uCollateralFlash.value = colFlash;
        u.uCollateralEnergy.value = colEnergy;
      }

      for (const coreMat of [
        centralCoreInnerMatRef.current,
        centralCoreBackMatRef.current,
        centralCoreFrontMatRef.current,
      ]) {
        if (!coreMat) continue;
        coreMat.uniforms.uTime.value = elapsed;
        coreMat.uniforms.uHoverBoost.value = animStateRef.current.hoverBoost;
        coreMat.uniforms.uDiveFade.value = diveFade;
        coreMat.uniforms.uReducedMotion.value = rmVal;
      }

      if (constellationPointMatRef.current) {
        const u = constellationPointMatRef.current.uniforms;
        u.uTime.value = elapsed;
        u.uPixelRatio.value = state.viewport.dpr;
        u.uActiveDomain.value = activeDomainIdx;
        u.uDiveFade.value = diveFade;
      }
    }

    if (rootGroupRef.current) {
      const tiltWeight = Math.max(0, 1 - diveFade * 1.25);
      const baseYaw = HERO_BASE_YAW - 0.1 * Math.min(1, s / 0.8) * tiltWeight;
      if (reducedMotion) {
        rootGroupRef.current.rotation.set(0, baseYaw, 0);
      } else {
        const ptr = pointerNdcRef.current;
        const idleYaw = Math.sin(idleSec * 0.3) * 0.055 * tiltWeight * idleRamp;
        const idlePitch = Math.sin(idleSec * 0.24) * 0.025 * tiltWeight * idleRamp;
        const targetRotX =
          (ptr.active ? -ptr.y * 0.08 * idleRamp : idlePitch) * tiltWeight;
        const targetRotY =
          baseYaw + (ptr.active ? ptr.x * 0.14 * idleRamp : idleYaw) * tiltWeight;
        const targetRotZ =
          (ptr.active ? -ptr.x * 0.022 * idleRamp : 0) * tiltWeight;
        damp3(
          dampedRotationRef.current,
          [targetRotX, targetRotY, targetRotZ],
          0.22,
          delta
        );
        rootGroupRef.current.rotation.set(
          dampedRotationRef.current.x,
          dampedRotationRef.current.y,
          dampedRotationRef.current.z
        );
      }
    }
  });

  // Pointer & click domain routing using true 3D local coordinates
  const resolveDomainFromHit = (
    e: ThreeEvent<PointerEvent | MouseEvent>,
    isCerebellum: boolean
  ): BrainDomainId => {
    if (isCerebellum) return "occipital";
    if (rootGroupRef.current) {
      rootGroupRef.current.worldToLocal(TMP_HIT.copy(e.point));
      return classifyCorticalDomain3D(TMP_HIT.x, TMP_HIT.y, TMP_HIT.z);
    }
    return "parietal";
  };

  const handleSurfaceMove =
    (isCerebellum: boolean) => (e: ThreeEvent<PointerEvent>) => {
      if (getTransientDiveState().continuousStop > 0.4) return;
      const domTarget = e.nativeEvent.target as Element | null;
      if (domTarget?.closest("[data-ui-surface]")) return;
      e.stopPropagation();
      document.body.style.cursor = "pointer";
      const domainId = resolveDomainFromHit(e, isCerebellum);
      if (pointerHoveredDomainRef.current !== domainId) {
        pointerHoveredDomainRef.current = domainId;
        onDomainChange?.(domainId);
        invalidate();
      }
    };

  const handleSurfaceOut = (e: ThreeEvent<PointerEvent>) => {
    if (getTransientDiveState().continuousStop > 0.4) return;
    e.stopPropagation();
    if (pointerHoveredDomainRef.current !== null) {
      pointerHoveredDomainRef.current = null;
      document.body.style.cursor = "";
      onDomainChange?.(null);
      invalidate();
    }
  };

  const handleSurfaceClick =
    (isCerebellum: boolean) => (e: ThreeEvent<MouseEvent>) => {
      if (getTransientDiveState().continuousStop > 0.4) return;
      const domTarget = e.nativeEvent.target as Element | null;
      if (domTarget?.closest("[data-ui-surface]")) return;
      e.stopPropagation();
      const domainId = resolveDomainFromHit(e, isCerebellum);
      const targetRegion: BrainRegionId = isCerebellum
        ? "brainstem"
        : MACRO_TO_DEFAULT_REGION[domainId];
      onDomainChange?.(domainId);
      onDomainSelect?.(domainId, targetRegion);
      invalidate();
    };

  return (
    <group ref={rootGroupRef} scale={BRAIN_MACRO_SCALE} rotation={[0, HERO_BASE_YAW, 0]}>
      <group ref={siliconBaseGroupRef} name="plane-1-cyber-cortex-hybrid">
        {/* Bucket 1: Machined Semiconductor Armor Plates & Circular Gold Micro-Ports */}
        <mesh
          geometry={sceneSpecs.armorGeo}
          renderOrder={1}
          onPointerMove={handleSurfaceMove(false)}
          onPointerOut={handleSurfaceOut}
          onClick={handleSurfaceClick(false)}
        >
          <shaderMaterial ref={armorMatRef} args={[sceneSpecs.armorShader]} />
        </mesh>

        {/* Bucket 1: Internal Glowing 3D Fiber-Optic Neural Arbor Visible Through Clear Cortex */}
        <mesh geometry={sceneSpecs.internalArborGeo} renderOrder={1}>
          <shaderMaterial
            ref={internalArborMatRef}
            args={[sceneSpecs.internalArborShader]}
          />
        </mesh>

        {/* Recessed Thalamic Crystal Gem inside Interhemispheric Fissure */}
        <group ref={coreCrystalRef} position={[0, sceneSpecs.coreSaddleY, 0.05]}>
          <mesh geometry={sceneSpecs.thalamusInnerCoreGeo} renderOrder={1}>
            <shaderMaterial
              ref={centralCoreInnerMatRef}
              args={[sceneSpecs.centralCoreInnerShaderParams]}
            />
          </mesh>
          <mesh geometry={sceneSpecs.thalamusCrystalGeo} renderOrder={2}>
            <shaderMaterial
              ref={centralCoreBackMatRef}
              args={[sceneSpecs.centralCoreBackShaderParams]}
            />
          </mesh>
          <mesh geometry={sceneSpecs.thalamusCrystalGeo} renderOrder={3}>
            <shaderMaterial
              ref={centralCoreFrontMatRef}
              args={[sceneSpecs.centralCoreFrontShaderParams]}
            />
          </mesh>
        </group>

        {/* Bucket 2 (BackSide): Far Interior Glass Walls of Hemispheres & Cerebellum */}
        <mesh geometry={sceneSpecs.leftHemiGeo} renderOrder={2}>
          <shaderMaterial
            ref={leftCortexBackMatRef}
            args={[sceneSpecs.leftCortexBackShader]}
          />
        </mesh>
        <mesh geometry={sceneSpecs.rightHemiGeo} renderOrder={2}>
          <shaderMaterial
            ref={rightCortexBackMatRef}
            args={[sceneSpecs.rightCortexBackShader]}
          />
        </mesh>
        <mesh geometry={sceneSpecs.cerebellumGeo} renderOrder={2}>
          <shaderMaterial
            ref={cerebellumBackMatRef}
            args={[sceneSpecs.cerebellumBackShader]}
          />
        </mesh>

        {/* Bucket 3 (FrontSide): Near Smoked-Quartz Crystal Shells + Pointer Interaction */}
        <mesh
          geometry={sceneSpecs.leftHemiGeo}
          renderOrder={3}
          onPointerMove={handleSurfaceMove(false)}
          onPointerOut={handleSurfaceOut}
          onClick={handleSurfaceClick(false)}
        >
          <shaderMaterial
            ref={leftCortexFrontMatRef}
            args={[sceneSpecs.leftCortexFrontShader]}
          />
        </mesh>
        <mesh
          geometry={sceneSpecs.rightHemiGeo}
          renderOrder={3}
          onPointerMove={handleSurfaceMove(false)}
          onPointerOut={handleSurfaceOut}
          onClick={handleSurfaceClick(false)}
        >
          <shaderMaterial
            ref={rightCortexFrontMatRef}
            args={[sceneSpecs.rightCortexFrontShader]}
          />
        </mesh>
        <mesh
          geometry={sceneSpecs.cerebellumGeo}
          renderOrder={3}
          onPointerMove={handleSurfaceMove(true)}
          onPointerOut={handleSurfaceOut}
          onClick={handleSurfaceClick(true)}
        >
          <shaderMaterial
            ref={cerebellumFrontMatRef}
            args={[sceneSpecs.cerebellumFrontShader]}
          />
        </mesh>

        {/* Bucket 4: Graceful Bioluminescent Descending Ventral Strings of Light */}
        <mesh geometry={sceneSpecs.lightStringsGeo} renderOrder={4}>
          <shaderMaterial
            ref={lightStringsMatRef}
            args={[sceneSpecs.lightStringsShader]}
          />
        </mesh>

        {/* Bucket 5: Internal Neural Arbor Synapses + Sparse Cortical & String Glints */}
        <points geometry={sceneSpecs.constellationPointsGeo} renderOrder={5}>
          <shaderMaterial
            ref={constellationPointMatRef}
            args={[sceneSpecs.constellationPointShaderParams]}
          />
        </points>
      </group>
    </group>
  );
}
