"use client";

// ── Cyber-Brain v2 Multi-Plane 3D Stack & 1,800-Node Volumetric Gyri Cloud ─
// Named `three` imports only. Zero dynamic PointLights; 100% React 19 Compiler
// safe (imperative uniform updates happen strictly through material refs).

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { damp, damp3 } from "maath/easing";
import { useEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  EdgesGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LineBasicMaterial,
  LinearSRGBColorSpace,
  Matrix4,
  OctahedronGeometry,
  RingGeometry,
  SRGBColorSpace,
  ShaderMaterial,
  Shape,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
} from "three";
import {
  BRAIN_HALF_EXTENT,
  BRAIN_WORLD_SPAN,
  CHIPLET_CONTOURS,
  GYRI_CLOUD_NODES,
  GYRI_FILAMENT_INDICES,
  INTERPOSER_CONTOURS,
  MEDIAL_RAIL_X,
  TSV_PADS,
  cloudCanopyDomeHeight,
  pointInPolygon,
  seededRandom,
  type ClosedBezierContour,
} from "./brainContours";
import {
  createCentralCoreShaderParams,
  createCloudCanopyShaderParams,
  createCloudConstellationPointShaderParams,
  createCorticalDieShaderParams,
  createInterposerGlassShaderParams,
  createPlaceholderTexture,
  createTsvPacketShaderParams,
  createTsvWaveguideShaderParams,
} from "./brainShaders";
import {
  getTransientDiveState,
} from "@/lib/brainDiveStore";
import { sampleSymphonyClock } from "@/lib/symphonyStore";
import {
  getThemePaletteSnapshot,
  subscribeThemePalette,
} from "@/lib/themeMotionStore";
import { createPhotonSolitonGeometry } from "./neurons/neuronParts";
import {
  DOMAIN_INDEX_MAP,
  MACRO_TO_DEFAULT_REGION,
  type BrainDomainId,
  type BrainRegionId,
  type ResolvedThemePalette,
} from "./types";

const PACKET_COUNT = 84;

// ── Planar UV Generator mapping (sx, sy) ∈ [-5, +5]² -> [0, 1]² ────────────

const PLANAR_BRAIN_UV_GENERATOR = {
  generateTopUV(
    _geometry: BufferGeometry,
    vertices: number[],
    indexA: number,
    indexB: number,
    indexC: number
  ): [Vector2, Vector2, Vector2] {
    const toUV = (idx: number) =>
      new Vector2(
        (vertices[idx * 3] + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN,
        (vertices[idx * 3 + 1] + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN
      );
    return [toUV(indexA), toUV(indexB), toUV(indexC)];
  },
  generateSideWallUV(
    _geometry: BufferGeometry,
    vertices: number[],
    indexA: number,
    indexB: number,
    indexC: number,
    indexD: number
  ): [Vector2, Vector2, Vector2, Vector2] {
    const toUV = (idx: number) =>
      new Vector2(
        (vertices[idx * 3] + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN,
        (vertices[idx * 3 + 1] + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN
      );
    return [toUV(indexA), toUV(indexB), toUV(indexC), toUV(indexD)];
  },
};

function contourToShape(contour: ClosedBezierContour): Shape {
  const shape = new Shape();
  shape.moveTo(contour.start[0], contour.start[1]);
  for (const seg of contour.segments) {
    shape.bezierCurveTo(
      seg.cp1[0],
      seg.cp1[1],
      seg.cp2[0],
      seg.cp2[1],
      seg.to[0],
      seg.to[1]
    );
  }
  shape.closePath();
  return shape;
}

/**
 * Subdivides flat extruded planar polygons and lifts vertices along +sz
 * using `cloudCanopyDomeHeight(sx, sy)` to sculpt a true 3D curved cortical dome.
 */
function sculptExtrudedCorticalDome(
  rawGeo: ExtrudeGeometry,
  depth: number,
  domeScale: number
): BufferGeometry {
  const base = rawGeo.toNonIndexed();
  rawGeo.dispose();

  let pos = Array.from(base.getAttribute("position").array);
  let uv = Array.from(base.getAttribute("uv").array);
  base.dispose();

  const maxEdgeSq = 0.42 * 0.42;
  for (let pass = 0; pass < 2; pass++) {
    const nextPos: number[] = [];
    const nextUv: number[] = [];
    const triCount = pos.length / 9;

    for (let t = 0; t < triCount; t++) {
      const p0 = t * 9;
      const u0 = t * 6;
      const d01 =
        (pos[p0 + 3] - pos[p0]) ** 2 + (pos[p0 + 4] - pos[p0 + 1]) ** 2;
      const d12 =
        (pos[p0 + 6] - pos[p0 + 3]) ** 2 + (pos[p0 + 7] - pos[p0 + 4]) ** 2;
      const d20 =
        (pos[p0] - pos[p0 + 6]) ** 2 + (pos[p0 + 1] - pos[p0 + 7]) ** 2;

      const longest = Math.max(d01, d12, d20);
      if (longest <= maxEdgeSq) {
        for (let k = 0; k < 9; k++) nextPos.push(pos[p0 + k]);
        for (let k = 0; k < 6; k++) nextUv.push(uv[u0 + k]);
        continue;
      }

      // Split across the longest 2D edge into 2 triangles
      let a = 0;
      let b = 1;
      let c = 2;
      if (d12 >= d01 && d12 >= d20) {
        a = 1;
        b = 2;
        c = 0;
      } else if (d20 >= d01 && d20 >= d12) {
        a = 2;
        b = 0;
        c = 1;
      }

      const ax = pos[p0 + a * 3];
      const ay = pos[p0 + a * 3 + 1];
      const az = pos[p0 + a * 3 + 2];
      const bx = pos[p0 + b * 3];
      const by = pos[p0 + b * 3 + 1];
      const bz = pos[p0 + b * 3 + 2];
      const cx = pos[p0 + c * 3];
      const cy = pos[p0 + c * 3 + 1];
      const cz = pos[p0 + c * 3 + 2];

      const mx = (ax + bx) * 0.5;
      const my = (ay + by) * 0.5;
      const mz = (az + bz) * 0.5;

      const au = uv[u0 + a * 2];
      const av = uv[u0 + a * 2 + 1];
      const bu = uv[u0 + b * 2];
      const bv = uv[u0 + b * 2 + 1];
      const cu = uv[u0 + c * 2];
      const cv = uv[u0 + c * 2 + 1];
      const mu = (au + bu) * 0.5;
      const mv = (av + bv) * 0.5;

      nextPos.push(ax, ay, az, mx, my, mz, cx, cy, cz);
      nextUv.push(au, av, mu, mv, cu, cv);

      nextPos.push(mx, my, mz, bx, by, bz, cx, cy, cz);
      nextUv.push(mu, mv, bu, bv, cu, cv);
    }

    pos = nextPos;
    uv = nextUv;
  }

  for (let i = 0; i < pos.length; i += 3) {
    const sx = pos[i];
    const sy = pos[i + 1];
    const sz = pos[i + 2];
    const liftWeight = Math.max(
      0,
      Math.min(1, (sz + 0.02) / Math.max(0.01, depth * 0.65))
    );
    pos[i + 2] =
      sz + cloudCanopyDomeHeight(sx, sy) * domeScale * (0.24 + 0.76 * liftWeight);
  }

  const out = new BufferGeometry();
  out.setAttribute("position", new Float32BufferAttribute(pos, 3));
  out.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  out.computeVertexNormals();
  return out;
}

/**
 * Builds a split-hemisphere 3D domed mesh over `interposerA-left` & `interposerA-right`,
 * keeping the central longitudinal medial fissure canyon 100% open!
 */
function buildSplitDomedCanopyGeometry(gridRes = 56): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const splitPolys = INTERPOSER_CONTOURS.filter((c) => c.tier === "A").map(
    (c) => c.contour.points
  );

  const stride = gridRes + 1;
  const insideHemi = new Int8Array(stride * stride); // 0 = outside, 1 = right, -1 = left

  for (let iy = 0; iy <= gridRes; iy++) {
    const v = iy / gridRes;
    const sy = -BRAIN_HALF_EXTENT + v * BRAIN_WORLD_SPAN;
    for (let ix = 0; ix <= gridRes; ix++) {
      const u = ix / gridRes;
      const sx = -BRAIN_HALF_EXTENT + u * BRAIN_WORLD_SPAN;
      const wy = cloudCanopyDomeHeight(sx, sy);
      positions.push(sx, wy, -sy);
      uvs.push(u, v);

      for (const poly of splitPolys) {
        if (pointInPolygon([sx, sy], poly)) {
          insideHemi[iy * stride + ix] = sx >= 0 ? 1 : -1;
          break;
        }
      }
    }
  }

  for (let iy = 0; iy < gridRes; iy++) {
    for (let ix = 0; ix < gridRes; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      const ha = insideHemi[a];
      const hb = insideHemi[b];
      const hc = insideHemi[c];
      const hd = insideHemi[d];

      // Never bridge triangles across opposite hemispheres (preserves open fissure!)
      const hasLeft = ha < 0 || hb < 0 || hc < 0 || hd < 0;
      const hasRight = ha > 0 || hb > 0 || hc > 0 || hd > 0;
      if ((hasLeft || hasRight) && !(hasLeft && hasRight)) {
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function resolveAccentHex(
  accent: "primary" | "secondary" | "tertiary" | "quaternary" | "quinary",
  palette: ResolvedThemePalette
): string {
  return palette[accent];
}

// ── Component Props ────────────────────────────────────────────────────────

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
  const interposerAGroupRef = useRef<Group>(null);
  const interposerBGroupRef = useRef<Group>(null);
  const cloudGroupRef = useRef<Group>(null);
  const coreCrystalRef = useRef<Group>(null);
  const chipletGroupRefs = useRef<(Group | null)[]>([]);
  const waveguideInstRef = useRef<InstancedMesh>(null);
  const packetInstRef = useRef<InstancedMesh>(null);

  // Material refs (imperatively mutated in effects & useFrame — never during render)
  const dieMatRefs = useRef<(ShaderMaterial | null)[]>([]);
  const dieEdgeMatRefs = useRef<(LineBasicMaterial | null)[]>([]);
  const centralCoreMatRef = useRef<ShaderMaterial>(null);
  const interposerMatRefs = useRef<(ShaderMaterial | null)[]>([]);
  const interposerEdgeMatRefs = useRef<(LineBasicMaterial | null)[]>([]);
  const waveguideMatRef = useRef<ShaderMaterial>(null);
  const packetMatRef = useRef<ShaderMaterial>(null);
  const canopyMatRef = useRef<ShaderMaterial>(null);
  const constellationPointMatRef = useRef<ShaderMaterial>(null);
  const constellationLineMatRef = useRef<LineBasicMaterial>(null);

  const pointerHoveredDomainRef = useRef<BrainDomainId | null>(null);
  const externalDomainRef = useRef<BrainDomainId | null>(activeDomainId);
  const pointerNdcRef = useRef({ x: 0, y: 0, active: false });
  const dampedRotationRef = useRef(new Vector3(0, 0, 0));
  const animStateRef = useRef({
    scroll: 0,
    diveFade: 0,
    hoverBoost: 0,
    chipletHover: new Float32Array(CHIPLET_CONTOURS.length),
  });

  // Sync latest React props into refs & trigger demand render if paused
  useEffect(() => {
    externalDomainRef.current = activeDomainId;
    invalidate();
  }, [activeDomainId, invalidate]);

  // ── Immutable Geometry & Initial Shader Parameter Specs ──────────────────

  const sceneSpecs = useMemo(() => {
    const initialPalette = getThemePaletteSnapshot();

    const albedoPlaceholder = createPlaceholderTexture(14, 18, 32, 0);
    const maskPlaceholder = createPlaceholderTexture(0, 0, 0, 255);
    const normalPlaceholder = createPlaceholderTexture(128, 128, 255, 255);
    const canopyPlaceholder = createPlaceholderTexture(43, 232, 201, 0);

    // 1. Stratum 0: 10 Scalloped & 3D-Domed Cortical + Brainstem Silicon Chiplets
    const chiplets = CHIPLET_CONTOURS.map((spec) => {
      const shape = contourToShape(spec.contour);
      const dieDepth = spec.id === "hub-callosum" ? 0.16 : 0.14;
      const rawDieGeo = new ExtrudeGeometry(shape, {
        depth: dieDepth,
        bevelEnabled: true,
        bevelThickness: 0.024,
        bevelSize: 0.018,
        bevelSegments: 2,
        curveSegments: 18,
        UVGenerator: PLANAR_BRAIN_UV_GENERATOR,
      });
      const dieGeo = sculptExtrudedCorticalDome(rawDieGeo, dieDepth, 0.52);
      const edgeGeo = new EdgesGeometry(dieGeo, 38);
      const accentHex = resolveAccentHex(spec.accent, initialPalette);
      const shaderParams = createCorticalDieShaderParams({
        albedoMap: albedoPlaceholder,
        maskMap: maskPlaceholder,
        normalMap: normalPlaceholder,
        accentHex,
        palette: initialPalette,
      });
      return { spec, dieGeo, edgeGeo, accentHex, shaderParams };
    });

    // 2. Central Faceted Photonic Diamond Core + Precision Aperture Ring
    const thalamusCrystalGeo = new OctahedronGeometry(0.4, 0);
    thalamusCrystalGeo.scale(1.22, 0.42, 1.26);
    const coreApertureGeo = new RingGeometry(0.42, 0.49, 8, 1);
    coreApertureGeo.rotateX(-Math.PI / 2);
    const twinRailGeo = new BoxGeometry(0.024, 0.028, 2.38);
    const centralCoreShaderParams = createCentralCoreShaderParams(initialPalette);

    // 3. 4 Split-Hemisphere Domed Translucent Smoked-Quartz Glass Interposers
    const interposers = INTERPOSER_CONTOURS.map((spec) => {
      const shape = contourToShape(spec.contour);
      const bevel = spec.tier === "A" ? 0.006 : 0.005;
      const rawInterGeo = new ExtrudeGeometry(shape, {
        depth: spec.thickness,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 1,
        curveSegments: 18,
        UVGenerator: PLANAR_BRAIN_UV_GENERATOR,
      });
      const geo = sculptExtrudedCorticalDome(rawInterGeo, spec.thickness, 0.44);
      const edgeGeo = new EdgesGeometry(geo, 38);
      const layerPhase = spec.tier === "A" ? 0.0 : 0.5;
      const rimHex =
        spec.tier === "A" ? initialPalette.quaternary : initialPalette.secondary;
      const shaderParams = createInterposerGlassShaderParams({
        maskMap: maskPlaceholder,
        layerPhase,
        palette: initialPalette,
      });
      return { spec, geo, edgeGeo, rimHex, shaderParams };
    });

    // 4. Pinpoint Vertical TSV Waveguides & Bidirectional Optical Packets
    const waveguideGeo = new CylinderGeometry(0.0085, 0.0085, 1.0, 6, 1, true);
    waveguideGeo.translate(0, 0.5, 0);

    const padCount = TSV_PADS.length;
    const wgAccents = new Float32Array(padCount);
    const wgDomes = new Float32Array(padCount);
    for (let i = 0; i < padCount; i++) {
      const pad = TSV_PADS[i];
      wgAccents[i] = pad.accentIndex;
      wgDomes[i] = cloudCanopyDomeHeight(pad.sx, pad.sy);
    }
    waveguideGeo.setAttribute("aAccentIndex", new InstancedBufferAttribute(wgAccents, 1));
    waveguideGeo.setAttribute("aDomeHeight", new InstancedBufferAttribute(wgDomes, 1));
    const waveguideShaderParams = createTsvWaveguideShaderParams(initialPalette);

    const packetGeo = createPhotonSolitonGeometry();
    const pktMeta = new Float32Array(PACKET_COUNT * 4);
    const pktDomes = new Float32Array(PACKET_COUNT);
    for (let i = 0; i < PACKET_COUNT; i++) {
      const pad = TSV_PADS[(i * 2) % padCount];
      const phase = seededRandom(i * 29.3 + 4.1);
      const speed = 0.26 + seededRandom(i * 61.7 + 9.3) * 0.36;
      const dir = i % 7 === 0 || i % 5 === 0 ? -1.0 : 1.0;
      pktMeta[i * 4] = phase;
      pktMeta[i * 4 + 1] = speed;
      pktMeta[i * 4 + 2] = dir;
      pktMeta[i * 4 + 3] = pad.accentIndex;
      pktDomes[i] = cloudCanopyDomeHeight(pad.sx, pad.sy);
    }
    packetGeo.setAttribute("aPacketMeta", new InstancedBufferAttribute(pktMeta, 4));
    packetGeo.setAttribute("aDomeHeight", new InstancedBufferAttribute(pktDomes, 1));
    const packetShaderParams = createTsvPacketShaderParams(initialPalette);

    // 5. Split-Hemisphere Canopy & 1,800-Node Spectral Volumetric Gyri Point-Cloud
    const canopyGeo = buildSplitDomedCanopyGeometry(56);
    const canopyShaderParams = createCloudCanopyShaderParams({
      canopyMap: canopyPlaceholder,
      palette: initialPalette,
    });

    const nodeCount = GYRI_CLOUD_NODES.length;
    const constellationPointsGeo = new BufferGeometry();
    const ptPositions = new Float32Array(nodeCount * 3);
    const ptAccents = new Float32Array(nodeCount);
    const ptDomains = new Float32Array(nodeCount);
    const ptScales = new Float32Array(nodeCount);
    const ptCoreProx = new Float32Array(nodeCount);
    const ptGyriPhase = new Float32Array(nodeCount);

    for (let i = 0; i < nodeCount; i++) {
      const n = GYRI_CLOUD_NODES[i];
      ptPositions[i * 3] = n.position[0];
      ptPositions[i * 3 + 1] = n.position[1];
      ptPositions[i * 3 + 2] = n.position[2];
      ptAccents[i] = n.accentIndex;
      ptDomains[i] = n.domainIndex;
      ptScales[i] = n.scale;
      ptCoreProx[i] = n.coreProximity;
      ptGyriPhase[i] = n.gyriPhase;
    }
    constellationPointsGeo.setAttribute(
      "position",
      new Float32BufferAttribute(ptPositions, 3)
    );
    constellationPointsGeo.setAttribute(
      "aAccentIndex",
      new Float32BufferAttribute(ptAccents, 1)
    );
    constellationPointsGeo.setAttribute(
      "aDomainIndex",
      new Float32BufferAttribute(ptDomains, 1)
    );
    constellationPointsGeo.setAttribute("aScale", new Float32BufferAttribute(ptScales, 1));
    constellationPointsGeo.setAttribute(
      "aCoreProximity",
      new Float32BufferAttribute(ptCoreProx, 1)
    );
    constellationPointsGeo.setAttribute(
      "aGyriPhase",
      new Float32BufferAttribute(ptGyriPhase, 1)
    );

    const constellationPointShaderParams =
      createCloudConstellationPointShaderParams(initialPalette);

    const constellationLinesGeo = new BufferGeometry();
    const linePositions = new Float32Array(GYRI_FILAMENT_INDICES.length * 3);
    for (let i = 0; i < GYRI_FILAMENT_INDICES.length; i++) {
      const node = GYRI_CLOUD_NODES[GYRI_FILAMENT_INDICES[i]];
      linePositions[i * 3] = node.position[0];
      linePositions[i * 3 + 1] = node.position[1];
      linePositions[i * 3 + 2] = node.position[2];
    }
    constellationLinesGeo.setAttribute(
      "position",
      new Float32BufferAttribute(linePositions, 3)
    );

    return {
      initialQuaternaryHex: initialPalette.quaternary,
      albedoPlaceholder,
      maskPlaceholder,
      normalPlaceholder,
      canopyPlaceholder,
      chiplets,
      thalamusCrystalGeo,
      coreApertureGeo,
      twinRailGeo,
      centralCoreShaderParams,
      interposers,
      waveguideGeo,
      waveguideShaderParams,
      packetGeo,
      packetShaderParams,
      canopyGeo,
      canopyShaderParams,
      constellationPointsGeo,
      constellationPointShaderParams,
      constellationLinesGeo,
    };
  }, []);

  // ── Populate Static Instance Anchors Once on Mount ───────────────────────

  useEffect(() => {
    const wgMesh = waveguideInstRef.current;
    const pktMesh = packetInstRef.current;
    const mat = new Matrix4();

    if (wgMesh) {
      for (let i = 0; i < TSV_PADS.length; i++) {
        const pad = TSV_PADS[i];
        mat.makeTranslation(pad.x, 0, pad.z);
        wgMesh.setMatrixAt(i, mat);
      }
      wgMesh.instanceMatrix.needsUpdate = true;
    }

    if (pktMesh) {
      for (let i = 0; i < PACKET_COUNT; i++) {
        const pad = TSV_PADS[(i * 2) % TSV_PADS.length];
        mat.makeTranslation(pad.x, 0, pad.z);
        pktMesh.setMatrixAt(i, mat);
      }
      pktMesh.instanceMatrix.needsUpdate = true;
    }
    invalidate();
  }, [invalidate]);

  // ── Load All 4 Cyber-Brain WebP Maps & Dispose Cleanly on Unmount ────────

  useEffect(() => {
    let cancelled = false;
    const loadedTextures: Texture[] = [];
    const loader = new TextureLoader();
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());

    const loadTex = (url: string, srgb: boolean): Promise<Texture> =>
      new Promise((resolve, reject) => {
        loader.load(
          url,
          (tex) => {
            tex.colorSpace = srgb ? SRGBColorSpace : LinearSRGBColorSpace;
            tex.anisotropy = maxAniso;
            tex.needsUpdate = true;
            resolve(tex);
          },
          undefined,
          reject
        );
      });

    Promise.all([
      loadTex("/brain/cyber-cortex-albedo.webp", true),
      loadTex("/brain/cortical-masks.webp", false),
      loadTex("/brain/cortical-normal.webp", false),
      loadTex("/brain/cloud-canopy.webp", true),
    ])
      .then(([albedoTex, maskTex, normalTex, canopyTex]) => {
        if (cancelled) {
          albedoTex.dispose();
          maskTex.dispose();
          normalTex.dispose();
          canopyTex.dispose();
          return;
        }
        loadedTextures.push(albedoTex, maskTex, normalTex, canopyTex);

        for (const dieMat of dieMatRefs.current) {
          if (dieMat) {
            dieMat.uniforms.uAlbedoMap.value = albedoTex;
            dieMat.uniforms.uMaskMap.value = maskTex;
            dieMat.uniforms.uNormalMap.value = normalTex;
          }
        }
        for (const interMat of interposerMatRefs.current) {
          if (interMat) {
            interMat.uniforms.uMaskMap.value = maskTex;
          }
        }
        if (canopyMatRef.current) {
          canopyMatRef.current.uniforms.uCanopyMap.value = canopyTex;
        }

        invalidate();
        onReady?.();
      })
      .catch(() => {
        if (!cancelled) {
          invalidate();
          onReady?.();
        }
      });

    return () => {
      cancelled = true;
      for (const tex of loadedTextures) tex.dispose();
    };
  }, [gl, invalidate, onReady]);

  // ── Dispose All Imperative Geometries & Placeholders on Unmount ──────────

  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
      sceneSpecs.albedoPlaceholder.dispose();
      sceneSpecs.maskPlaceholder.dispose();
      sceneSpecs.normalPlaceholder.dispose();
      sceneSpecs.canopyPlaceholder.dispose();

      for (const c of sceneSpecs.chiplets) {
        c.dieGeo.dispose();
        c.edgeGeo.dispose();
      }
      sceneSpecs.thalamusCrystalGeo.dispose();
      sceneSpecs.coreApertureGeo.dispose();
      sceneSpecs.twinRailGeo.dispose();

      for (const inter of sceneSpecs.interposers) {
        inter.geo.dispose();
        inter.edgeGeo.dispose();
      }

      sceneSpecs.waveguideGeo.dispose();
      sceneSpecs.packetGeo.dispose();
      sceneSpecs.canopyGeo.dispose();
      sceneSpecs.constellationPointsGeo.dispose();
      sceneSpecs.constellationLinesGeo.dispose();
    };
  }, [sceneSpecs]);

  // ── Live CSS Theme Uniform Synchronization ─────────────────────────────

  useEffect(() => {
    const syncUniforms = () => {
      const p = getThemePaletteSnapshot();
      const isLightVal = p.isLight ? 1 : 0;

      for (let i = 0; i < CHIPLET_CONTOURS.length; i++) {
        const hex = resolveAccentHex(CHIPLET_CONTOURS[i].accent, p);
        const dieMat = dieMatRefs.current[i];
        if (dieMat) {
          dieMat.uniforms.uAccent.value.set(hex);
          dieMat.uniforms.uPrimary.value.set(p.primary);
          dieMat.uniforms.uQuaternary.value.set(p.quaternary);
          dieMat.uniforms.uQuinary.value.set(p.quinary);
          dieMat.uniforms.uSurface.value.set(p.surfaceColor);
          dieMat.uniforms.uBoard.value.set(p.boardColor);
          dieMat.uniforms.uIsLight.value = isLightVal;
        }
        dieEdgeMatRefs.current[i]?.color.set(hex);
      }

      if (centralCoreMatRef.current) {
        const u = centralCoreMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uQuaternary.value.set(p.quaternary);
        u.uQuinary.value.set(p.quinary);
      }

      for (let i = 0; i < INTERPOSER_CONTOURS.length; i++) {
        const interMat = interposerMatRefs.current[i];
        if (interMat) {
          const u = interMat.uniforms;
          u.uIsLight.value = isLightVal;
          u.uBoard.value.set(p.boardColor);
          u.uPrimary.value.set(p.primary);
          u.uSecondary.value.set(p.secondary);
          u.uTertiary.value.set(p.tertiary);
          u.uQuaternary.value.set(p.quaternary);
          u.uQuinary.value.set(p.quinary);
        }
        const rimColor =
          INTERPOSER_CONTOURS[i].tier === "A" ? p.quaternary : p.secondary;
        interposerEdgeMatRefs.current[i]?.color.set(rimColor);
      }

      for (const mat of [
        waveguideMatRef.current,
        packetMatRef.current,
        constellationPointMatRef.current,
      ]) {
        if (!mat) continue;
        const u = mat.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
        u.uQuaternary.value.set(p.quaternary);
        u.uQuinary.value.set(p.quinary);
      }

      if (canopyMatRef.current) {
        canopyMatRef.current.uniforms.uIsLight.value = isLightVal;
        canopyMatRef.current.uniforms.uSecondary.value.set(p.secondary);
        canopyMatRef.current.uniforms.uQuaternary.value.set(p.quaternary);
        canopyMatRef.current.uniforms.uQuinary.value.set(p.quinary);
      }
      if (constellationLineMatRef.current) {
        constellationLineMatRef.current.color.set(p.quaternary);
        constellationLineMatRef.current.opacity = p.isLight ? 0.34 : 0.22;
      }

      invalidate();
    };

    syncUniforms();
    const unsub = subscribeThemePalette(syncUniforms);

    return unsub;
  }, [invalidate]);

  // ── Pointer Parallax Listener ────────────────────────────────────────────

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      pointerNdcRef.current.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerNdcRef.current.y = -(e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      pointerNdcRef.current.active = true;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  // ── Consolidated `useFrame` Differential 5-Plane Parallax & Shader Tick ──

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const elapsed = reducedMotion ? 2.1 : state.clock.elapsedTime;
    const anim = animStateRef.current;
    const dive = getTransientDiveState();

    const activeDomain = pointerHoveredDomainRef.current ?? externalDomainRef.current;
    const targetScroll = dive.heroProgress;
    const targetDiveFade = Math.max(
      0,
      Math.min(1, (dive.continuousStop - 0.35) / 0.55)
    );

    if (reducedMotion) {
      anim.scroll = targetScroll;
      anim.diveFade = targetDiveFade;
      anim.hoverBoost = activeDomain ? 1 : 0;
    } else {
      damp(anim, "scroll", targetScroll, 0.16, delta);
      damp(anim, "diveFade", targetDiveFade, 0.18, delta);
      damp(anim, "hoverBoost", activeDomain ? 1 : 0, 0.16, delta);
    }

    const s = anim.scroll;
    const diveFade = anim.diveFade;
    const hoverLift = activeDomain && !reducedMotion && diveFade < 0.4 ? 0.08 : 0;

    // Differential vertical plane separation multipliers:
    //   • 0.45x silicon dies (slight grounding counter-shift so explosion centers gracefully)
    //   • 0.95x split interposer tier A
    //   • 1.20x split interposer tier B
    //   • 1.45x 1,800-node volumetric gyri point-cloud & split canopy
    const ySiliconBase = -s * 0.45 * 0.24;
    const yInterA = 0.24 + s * 0.95 * 0.62 + hoverLift * 0.5;
    const yInterB = 0.44 + s * 1.2 * 0.76 + hoverLift * 0.8;
    const yCloud = 0.62 + s * 1.45 * 0.92 + hoverLift;

    if (siliconBaseGroupRef.current) {
      siliconBaseGroupRef.current.position.y = ySiliconBase;
    }
    if (interposerAGroupRef.current) {
      interposerAGroupRef.current.position.y = yInterA;
    }
    if (interposerBGroupRef.current) {
      interposerBGroupRef.current.position.y = yInterB;
    }
    if (cloudGroupRef.current) {
      cloudGroupRef.current.position.y = yCloud;
    }
    if (coreCrystalRef.current) {
      coreCrystalRef.current.visible = diveFade < 0.95;
      if (!reducedMotion) {
        coreCrystalRef.current.position.y = 0.28 + Math.sin(elapsed * 2.2) * 0.015;
      }
    }

    const dieTopWorldY = ySiliconBase + 0.15;

    if (waveguideMatRef.current) {
      waveguideMatRef.current.uniforms.uDieBaseY.value = dieTopWorldY;
      waveguideMatRef.current.uniforms.uCloudBaseY.value = yCloud;
      waveguideMatRef.current.uniforms.uTime.value = elapsed;
      waveguideMatRef.current.uniforms.uDiveFade.value = diveFade;
    }
    if (packetMatRef.current) {
      const clock = sampleSymphonyClock();
      packetMatRef.current.uniforms.uDieBaseY.value = dieTopWorldY;
      packetMatRef.current.uniforms.uCloudBaseY.value = yCloud;
      packetMatRef.current.uniforms.uTime.value = elapsed;
      packetMatRef.current.uniforms.uMusicalBarPos.value = reducedMotion
        ? 0.25
        : clock.barPos;
      packetMatRef.current.uniforms.uBeatFlash.value = reducedMotion
        ? 0.2
        : clock.downbeatEnvelope;
      packetMatRef.current.uniforms.uDiveFade.value = diveFade;
    }
    if (centralCoreMatRef.current) {
      centralCoreMatRef.current.uniforms.uTime.value = elapsed;
      centralCoreMatRef.current.uniforms.uHoverBoost.value = anim.hoverBoost;
      centralCoreMatRef.current.uniforms.uDiveFade.value = diveFade;
    }

    for (let i = 0; i < INTERPOSER_CONTOURS.length; i++) {
      const interMat = interposerMatRefs.current[i];
      if (interMat) {
        interMat.uniforms.uTime.value = elapsed;
        interMat.uniforms.uHoverBoost.value = anim.hoverBoost;
        interMat.uniforms.uDiveFade.value = diveFade;
      }
      const interEdge = interposerEdgeMatRefs.current[i];
      if (interEdge) {
        interEdge.opacity = (INTERPOSER_CONTOURS[i].tier === "A" ? 0.44 : 0.4) * (1 - diveFade * 0.78);
      }
    }

    if (canopyMatRef.current) {
      canopyMatRef.current.uniforms.uTime.value = elapsed;
      canopyMatRef.current.uniforms.uDiveFade.value = diveFade;
    }
    if (constellationPointMatRef.current) {
      const u = constellationPointMatRef.current.uniforms;
      u.uTime.value = elapsed;
      u.uPixelRatio.value = state.viewport.dpr;
      u.uActiveDomain.value = activeDomain ? DOMAIN_INDEX_MAP[activeDomain] : -1;
      u.uDiveFade.value = diveFade;
    }
    if (constellationLineMatRef.current) {
      constellationLineMatRef.current.opacity = 0.22 * (1 - diveFade * 0.8);
    }

    for (let i = 0; i < CHIPLET_CONTOURS.length; i++) {
      const domainId = CHIPLET_CONTOURS[i].domainId;
      const isSelected = activeDomain === domainId;
      const targetHover = isSelected ? 1 : 0;
      const currentHover = reducedMotion
        ? targetHover
        : anim.chipletHover[i] +
          (targetHover - anim.chipletHover[i]) * Math.min(1, delta * 9);
      anim.chipletHover[i] = currentHover;

      const dieMat = dieMatRefs.current[i];
      if (dieMat) {
        dieMat.uniforms.uTime.value = elapsed;
        dieMat.uniforms.uHover.value = currentHover;
        dieMat.uniforms.uDiveFade.value = diveFade;
        dieMat.depthWrite = diveFade < 0.25;
      }
      const edgeMat = dieEdgeMatRefs.current[i];
      if (edgeMat) {
        edgeMat.opacity = (0.65 + currentHover * 0.35) * (1 - diveFade * 0.78);
      }
      const chipGroup = chipletGroupRefs.current[i];
      if (chipGroup) {
        chipGroup.position.y = reducedMotion ? 0 : currentHover * 0.06;
      }
    }

    // Subtle pointer / orbital tilt (attenuates cleanly when diving inside sub-cortex)
    if (rootGroupRef.current) {
      const tiltWeight = Math.max(0, 1 - diveFade * 1.25);
      const baseYaw = -0.11 * Math.min(1, s / 0.8) * tiltWeight;
      if (reducedMotion) {
        rootGroupRef.current.rotation.set(0, baseYaw, 0);
      } else {
        const ptr = pointerNdcRef.current;
        const idleYaw = Math.sin(elapsed * 0.3) * 0.055 * tiltWeight;
        const idlePitch = Math.cos(elapsed * 0.24) * 0.025 * tiltWeight;
        const targetRotX = (ptr.active ? -ptr.y * 0.085 : idlePitch) * tiltWeight;
        const targetRotY = baseYaw + (ptr.active ? ptr.x * 0.14 : idleYaw) * tiltWeight;
        const targetRotZ = (ptr.active ? -ptr.x * 0.025 : 0) * tiltWeight;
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

  // ── Chiplet Pointer & Lobe-to-Section Click Handlers ─────────────────────

  const handleChipletOver =
    (domainId: BrainDomainId) => (e: ThreeEvent<PointerEvent>) => {
      if (getTransientDiveState().continuousStop > 0.55) return;
      const domTarget = e.nativeEvent.target as Element | null;
      if (domTarget?.closest("[data-ui-surface]")) return;
      e.stopPropagation();
      document.body.style.cursor = "pointer";
      if (pointerHoveredDomainRef.current !== domainId) {
        pointerHoveredDomainRef.current = domainId;
        onDomainChange?.(domainId);
        invalidate();
      }
    };

  const handleChipletOut =
    (domainId: BrainDomainId) => (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (pointerHoveredDomainRef.current === domainId) {
        pointerHoveredDomainRef.current = null;
        document.body.style.cursor = "";
        onDomainChange?.(null);
        invalidate();
      }
    };

  const handleChipletClick =
    (domainId: BrainDomainId, chipletId: string) =>
    (e: ThreeEvent<MouseEvent>) => {
      if (getTransientDiveState().continuousStop > 0.55) return;
      const domTarget = e.nativeEvent.target as Element | null;
      if (domTarget?.closest("[data-ui-surface]")) return;
      e.stopPropagation();
      const targetRegion: BrainRegionId =
        chipletId === "brainstem-uplink"
          ? "brainstem"
          : MACRO_TO_DEFAULT_REGION[domainId];
      onDomainChange?.(domainId);
      onDomainSelect?.(domainId, targetRegion);
      invalidate();
    };

  const interposersTierA = sceneSpecs.interposers
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => item.spec.tier === "A");
  const interposersTierB = sceneSpecs.interposers
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => item.spec.tier === "B");

  return (
    <group ref={rootGroupRef}>
      {/* Plane 1 (0.45x): 10 Scalloped Cortical + Brainstem Silicon Chiplets & Radiant Core */}
      <group ref={siliconBaseGroupRef} name="plane-1-cyber-cortex-dies">
        {sceneSpecs.chiplets.map((chiplet, index) => (
          <group
            key={chiplet.spec.id}
            ref={(el) => {
              chipletGroupRefs.current[index] = el;
            }}
          >
            <mesh
              geometry={chiplet.dieGeo}
              rotation={[-Math.PI / 2, 0, 0]}
              onPointerOver={handleChipletOver(chiplet.spec.domainId)}
              onPointerOut={handleChipletOut(chiplet.spec.domainId)}
              onClick={handleChipletClick(chiplet.spec.domainId, chiplet.spec.id)}
            >
              <shaderMaterial
                ref={(el) => {
                  dieMatRefs.current[index] = el;
                }}
                args={[chiplet.shaderParams]}
              />
            </mesh>
            <lineSegments
              geometry={chiplet.edgeGeo}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <lineBasicMaterial
                ref={(el) => {
                  dieEdgeMatRefs.current[index] = el;
                }}
                color={chiplet.accentHex}
                transparent
                opacity={0.74}
                toneMapped={false}
              />
            </lineSegments>
          </group>
        ))}

        {/* Faceted Photonic Diamond Core + Aperture Frame + Twin-Rail Fissure Beams */}
        <group ref={coreCrystalRef} position={[0, 0.28, -0.04]}>
          <mesh geometry={sceneSpecs.thalamusCrystalGeo} renderOrder={2}>
            <shaderMaterial
              ref={centralCoreMatRef}
              args={[sceneSpecs.centralCoreShaderParams]}
            />
          </mesh>
          <mesh geometry={sceneSpecs.coreApertureGeo} position={[0, -0.02, 0]} renderOrder={2}>
            <lineBasicMaterial
              color={sceneSpecs.initialQuaternaryHex}
              transparent
              opacity={0.55}
              toneMapped={false}
            />
          </mesh>
          {/* Twin vertical medial fissure laser rails (anterior & posterior canyon segments) */}
          {([-MEDIAL_RAIL_X, MEDIAL_RAIL_X] as const).map((rx) => (
            <group key={rx}>
              <mesh
                geometry={sceneSpecs.twinRailGeo}
                position={[rx, -0.02, -2.3]}
                renderOrder={2}
              >
                <lineBasicMaterial
                  color={sceneSpecs.initialQuaternaryHex}
                  transparent
                  opacity={0.7}
                  toneMapped={false}
                />
              </mesh>
              <mesh
                geometry={sceneSpecs.twinRailGeo}
                position={[rx, -0.02, 2.22]}
                renderOrder={2}
              >
                <lineBasicMaterial
                  color={sceneSpecs.initialQuaternaryHex}
                  transparent
                  opacity={0.7}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Pinpoint Vertical TSV Waveguides & Bidirectional Optical Packets */}
      <instancedMesh
        ref={waveguideInstRef}
        args={[sceneSpecs.waveguideGeo, undefined, TSV_PADS.length]}
        frustumCulled={false}
      >
        <shaderMaterial
          ref={waveguideMatRef}
          args={[sceneSpecs.waveguideShaderParams]}
        />
      </instancedMesh>

      <instancedMesh
        ref={packetInstRef}
        args={[sceneSpecs.packetGeo, undefined, PACKET_COUNT]}
        frustumCulled={false}
      >
        <shaderMaterial
          ref={packetMatRef}
          args={[sceneSpecs.packetShaderParams]}
        />
      </instancedMesh>

      {/* Plane 3A (0.95x): Split Left & Right Hemisphere Lower Glass Interposers */}
      <group
        ref={interposerAGroupRef}
        position={[0, 0.24, 0]}
        name="plane-3a-split-interposers"
      >
        {interposersTierA.map(({ item, idx }) => (
          <group key={item.spec.id}>
            <mesh
              geometry={item.geo}
              rotation={[-Math.PI / 2, 0, 0]}
              renderOrder={3}
            >
              <shaderMaterial
                ref={(el) => {
                  interposerMatRefs.current[idx] = el;
                }}
                args={[item.shaderParams]}
              />
            </mesh>
            <lineSegments
              geometry={item.edgeGeo}
              rotation={[-Math.PI / 2, 0, 0]}
              renderOrder={4}
            >
              <lineBasicMaterial
                ref={(el) => {
                  interposerEdgeMatRefs.current[idx] = el;
                }}
                color={item.rimHex}
                transparent
                opacity={0.44}
                toneMapped={false}
              />
            </lineSegments>
          </group>
        ))}
      </group>

      {/* Plane 3B (1.20x): Split Left & Right Hemisphere Upper Glass Interposers */}
      <group
        ref={interposerBGroupRef}
        position={[0, 0.44, 0]}
        name="plane-3b-split-interposers"
      >
        {interposersTierB.map(({ item, idx }) => (
          <group key={item.spec.id}>
            <mesh
              geometry={item.geo}
              rotation={[-Math.PI / 2, 0, 0]}
              renderOrder={5}
            >
              <shaderMaterial
                ref={(el) => {
                  interposerMatRefs.current[idx] = el;
                }}
                args={[item.shaderParams]}
              />
            </mesh>
            <lineSegments
              geometry={item.edgeGeo}
              rotation={[-Math.PI / 2, 0, 0]}
              renderOrder={6}
            >
              <lineBasicMaterial
                ref={(el) => {
                  interposerEdgeMatRefs.current[idx] = el;
                }}
                color={item.rimHex}
                transparent
                opacity={0.4}
                toneMapped={false}
              />
            </lineSegments>
          </group>
        ))}
      </group>

      {/* Plane 4 (1.45x): Split-Hemisphere 1,800-Node Spectral Volumetric Gyri Point-Cloud */}
      <group ref={cloudGroupRef} position={[0, 0.62, 0]} name="plane-4-gyri-point-cloud">
        <mesh geometry={sceneSpecs.canopyGeo} renderOrder={7}>
          <shaderMaterial
            ref={canopyMatRef}
            args={[sceneSpecs.canopyShaderParams]}
          />
        </mesh>
        <lineSegments geometry={sceneSpecs.constellationLinesGeo} renderOrder={8}>
          <lineBasicMaterial
            ref={constellationLineMatRef}
            color={sceneSpecs.initialQuaternaryHex}
            transparent
            opacity={0.22}
            toneMapped={false}
          />
        </lineSegments>
        <points geometry={sceneSpecs.constellationPointsGeo} renderOrder={9}>
          <shaderMaterial
            ref={constellationPointMatRef}
            args={[sceneSpecs.constellationPointShaderParams]}
          />
        </points>
      </group>
    </group>
  );
}
