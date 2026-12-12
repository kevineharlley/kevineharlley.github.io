"use client";

// ── Cyber-Brain v3 Sculpted Bi-Hemispheric Crystal Cortex & 5-Bucket Optics ─
// Named `three` imports only. Zero dynamic PointLights; 100% React 19 Compiler
// safe (imperative uniform updates happen strictly through material refs).

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { damp, damp3 } from "maath/easing";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearSRGBColorSpace,
  Matrix4,
  NormalBlending,
  SRGBColorSpace,
  ShaderMaterial,
  ShapeUtils,
  SphereGeometry,
  Texture,
  TextureLoader,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import {
  BRAIN_HALF_EXTENT,
  BRAIN_WORLD_SPAN,
  CHIPLET_CONTOURS,
  GYRI_CLOUD_NODES,
  INTERPOSER_CONTOURS,
  TSV_PADS,
  centralSulcusY,
  classifyCorticalDomain,
  cloudCanopyDomeHeight,
  evalCerebellumDomeHeight,
  evalSulcusDepth,
  occipitalSulcusY,
  pointInPolygon,
  polygonEdgeDistance,
  seededRandom,
  sylvianSulcusX,
  type ClosedBezierContour,
  type Point2D,
} from "./brainContours";
import {
  createCentralCoreShaderParams,
  createCerebellumCrystalShaderParams,
  createCloudCanopyShaderParams,
  createCloudConstellationPointShaderParams,
  createCorticalDieShaderParams,
  createEndocraniumShaderParams,
  createInterposerGlassShaderParams,
  createPhotonicRibShaderParams,
  createPlaceholderTexture,
  createSulcalFilamentShaderParams,
  createThalamusInnerCoreShaderParams,
  createTsvPacketShaderParams,
  createTsvWaveguideShaderParams,
} from "./brainShaders";
import { getTransientDiveState } from "@/lib/brainDiveStore";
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
const TMP_HIT = new Vector3();

// ── Spike-Free Conforming 3D Sculpted Crystal Hemisphere & Gem Builders ────

function signedArea2D(pts: readonly Point2D[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area * 0.5;
}

function resampleClosedPolygon(
  points: readonly Point2D[],
  minSpacing: number,
  maxEdge: number
): Point2D[] {
  const deduped: Point2D[] = [];
  for (const p of points) {
    if (deduped.length === 0) {
      deduped.push([p[0], p[1]]);
      continue;
    }
    const prev = deduped[deduped.length - 1];
    if (Math.hypot(p[0] - prev[0], p[1] - prev[1]) >= minSpacing) {
      deduped.push([p[0], p[1]]);
    }
  }
  if (deduped.length > 2) {
    const first = deduped[0];
    const last = deduped[deduped.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) < minSpacing) {
      deduped.pop();
    }
  }
  if (signedArea2D(deduped) < 0) {
    deduped.reverse();
  }

  const out: Point2D[] = [];
  const count = deduped.length;
  for (let i = 0; i < count; i++) {
    const a = deduped[i];
    const b = deduped[(i + 1) % count];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(len / maxEdge));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/**
 * Builds a conforming manifold 3D sculpted crystal hemisphere or cerebellum (`meshGeo`)
 * with Red-Green subdivision, finite-difference dome/sulcus normals, `aCapMask`,
 * `aSulcusDepth`, and `aDomainIndex` (zero `edgeGeo` perimeter wireframes).
 */
function buildDomedSiliconWaferGeometry(opts: {
  contour: ClosedBezierContour;
  centroid: Point2D;
  depth: number;
  domeScale: number;
  baseLift?: number;
  chamferWidth: number;
  maxTriEdge: number;
  isInterposer?: boolean;
  isCerebellum?: boolean;
  insetFraction?: number;
}): BufferGeometry {
  const {
    contour,
    centroid,
    depth,
    domeScale,
    baseLift = 0,
    chamferWidth,
    maxTriEdge,
    isInterposer = false,
    isCerebellum = false,
    insetFraction = 0,
  } = opts;

  const basePoints: Point2D[] =
    insetFraction > 0
      ? contour.points.map(([x, y]) => [
          centroid[0] + (x - centroid[0]) * (1 - insetFraction),
          centroid[1] + (y - centroid[1]) * (1 - insetFraction),
        ])
      : contour.points;

  const cleanRing = resampleClosedPolygon(basePoints, 0.055, maxTriEdge * 0.85);
  const ringCount = cleanRing.length;

  const verts2D: Point2D[] = cleanRing.map(([x, y]) => [x, y]);
  const shapeVecs = cleanRing.map(([x, y]) => new Vector2(x, y));
  const rawFaces = ShapeUtils.triangulateShape(shapeVecs, []);

  let tris: [number, number, number][] = [];
  for (const [ia, ib, ic] of rawFaces) {
    const a = verts2D[ia];
    const b = verts2D[ib];
    const c = verts2D[ic];
    const area2 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area2) < 1e-9) continue;
    tris.push(area2 > 0 ? [ia, ib, ic] : [ia, ic, ib]);
  }

  // Indexed Red-Green shared-edge subdivision inside the closed boundary
  const maxEdgeSq = maxTriEdge * maxTriEdge;
  const distSq2D = (u: number, v: number) => {
    const dx = verts2D[u][0] - verts2D[v][0];
    const dy = verts2D[u][1] - verts2D[v][1];
    return dx * dx + dy * dy;
  };

  for (let pass = 0; pass < 6; pass++) {
    const midCache = new Map<string, number>();
    const nextTris: [number, number, number][] = [];
    let anySplit = false;

    const getMid = (u: number, v: number): number => {
      if (distSq2D(u, v) <= maxEdgeSq) return -1;
      const key = u < v ? `${u}_${v}` : `${v}_${u}`;
      const existing = midCache.get(key);
      if (existing !== undefined) return existing;
      const idx = verts2D.length;
      verts2D.push([
        (verts2D[u][0] + verts2D[v][0]) * 0.5,
        (verts2D[u][1] + verts2D[v][1]) * 0.5,
      ]);
      midCache.set(key, idx);
      anySplit = true;
      return idx;
    };

    for (const [a, b, c] of tris) {
      const mab = getMid(a, b);
      const mbc = getMid(b, c);
      const mca = getMid(c, a);
      const splitCount = (mab >= 0 ? 1 : 0) + (mbc >= 0 ? 1 : 0) + (mca >= 0 ? 1 : 0);

      if (splitCount === 0) {
        nextTris.push([a, b, c]);
      } else if (splitCount === 3) {
        nextTris.push([a, mab, mca], [mab, b, mbc], [mbc, c, mca], [mab, mbc, mca]);
      } else if (splitCount === 1) {
        let p0 = a;
        let p1 = b;
        let p2 = c;
        let m01 = mab;
        if (mbc >= 0) {
          p0 = b;
          p1 = c;
          p2 = a;
          m01 = mbc;
        } else if (mca >= 0) {
          p0 = c;
          p1 = a;
          p2 = b;
          m01 = mca;
        }
        nextTris.push([p0, m01, p2], [m01, p1, p2]);
      } else {
        let p0 = a;
        let p1 = b;
        let p2 = c;
        let m01 = mab;
        let m12 = mbc;
        if (mab < 0) {
          p0 = b;
          p1 = c;
          p2 = a;
          m01 = mbc;
          m12 = mca;
        } else if (mbc < 0) {
          p0 = c;
          p1 = a;
          p2 = b;
          m01 = mca;
          m12 = mab;
        }
        nextTris.push([m01, p1, m12]);
        if (distSq2D(p0, m12) <= distSq2D(p2, m01)) {
          nextTris.push([p0, m01, m12], [p0, m12, p2]);
        } else {
          nextTris.push([p0, m01, p2], [m01, m12, p2]);
        }
      }
    }

    tris = nextTris;
    if (!anySplit) break;
  }

  const evalDome = (sx: number, sy: number): number =>
    isCerebellum ? evalCerebellumDomeHeight(sx, sy) : cloudCanopyDomeHeight(sx, sy);

  const evalSulcus = (sx: number, sy: number): number => {
    if (isInterposer) return 0;
    if (isCerebellum) {
      return 0.5 - 0.5 * Math.cos((sy + 3.12) * 20.0);
    }
    return evalSulcusDepth(sx, sy);
  };

  const evalDomainIdx = (sx: number, sy: number): number => {
    if (isInterposer) return 0;
    if (isCerebellum) return DOMAIN_INDEX_MAP.occipital;
    return DOMAIN_INDEX_MAP[classifyCorticalDomain(sx, sy)];
  };

  const evalTopZ = (sx: number, sy: number): number => {
    const edgeDist = polygonEdgeDistance([sx, sy], cleanRing);
    const tEdge = Math.max(0, Math.min(1, edgeDist / Math.max(0.008, chamferWidth)));
    const smoothChamfer = tEdge * tEdge * (3 - 2 * tEdge);
    return baseLift + depth * (0.82 + 0.18 * smoothChamfer) + evalDome(sx, sy) * domeScale;
  };

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const capMasks: number[] = [];
  const sulcusDepths: number[] = [];
  const domainIndices: number[] = [];
  const indices: number[] = [];

  const eps = 0.015;
  for (let i = 0; i < verts2D.length; i++) {
    const [sx, sy] = verts2D[i];
    const sz = evalTopZ(sx, sy);
    positions.push(sx, sy, sz);
    capMasks.push(1.0);
    sulcusDepths.push(evalSulcus(sx, sy));
    domainIndices.push(evalDomainIdx(sx, sy));
    uvs.push(
      (sx + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN,
      (sy + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN
    );

    const dzdx = (evalDome(sx + eps, sy) - evalDome(sx - eps, sy)) * (domeScale / (2 * eps));
    const dzdy = (evalDome(sx, sy + eps) - evalDome(sx, sy - eps)) * (domeScale / (2 * eps));
    const nx = -dzdx;
    const ny = -dzdy;
    const nz = 1.0;
    const invLen = 1 / Math.hypot(nx, ny, nz);
    normals.push(nx * invLen, ny * invLen, nz * invLen);
  }

  for (const [ia, ib, ic] of tris) {
    indices.push(ia, ib, ic);
  }

  const skirtRings = isInterposer
    ? [
        { insetFrac: 0.0, zOffset: 0.0, nz: 0.25 },
        { insetFrac: 0.0, zOffset: -depth * 1.15, nz: -0.25 },
      ]
    : [
        { insetFrac: 0.0, zOffset: 0.0, nz: 0.42 },
        { insetFrac: -0.006, zOffset: -depth * 0.42, nz: 0.10 },
        { insetFrac: 0.032, zOffset: -depth * 1.05, nz: -0.45 },
        { insetFrac: 0.084, zOffset: -depth * 1.72, nz: -0.86 },
      ];

  const ringSteps = skirtRings.length;
  const sideBase = verts2D.length;
  for (let i = 0; i < ringCount; i++) {
    const prev = cleanRing[(i - 1 + ringCount) % ringCount];
    const curr = cleanRing[i];
    const next = cleanRing[(i + 1) % ringCount];

    const dx1 = curr[0] - prev[0];
    const dy1 = curr[1] - prev[1];
    const l1 = Math.max(1e-5, Math.hypot(dx1, dy1));
    const dx2 = next[0] - curr[0];
    const dy2 = next[1] - curr[1];
    const l2 = Math.max(1e-5, Math.hypot(dx2, dy2));

    const nxRaw = dy1 / l1 + dy2 / l2;
    const nyRaw = -(dx1 / l1 + dx2 / l2);
    const nLen = Math.max(1e-5, Math.hypot(nxRaw, nyRaw));
    const nx2 = nxRaw / nLen;
    const ny2 = nyRaw / nLen;

    const topZ = evalTopZ(curr[0], curr[1]);
    const u = (curr[0] + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN;
    const v = (curr[1] + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN;
    const sulc = evalSulcus(curr[0], curr[1]);
    const domIdx = evalDomainIdx(curr[0], curr[1]);

    for (let r = 0; r < ringSteps; r++) {
      const specRing = skirtRings[r];
      const rx = curr[0] + (centroid[0] - curr[0]) * specRing.insetFrac;
      const ry = curr[1] + (centroid[1] - curr[1]) * specRing.insetFrac;
      const rz = topZ + specRing.zOffset;

      const xyScale = Math.sqrt(Math.max(0.05, 1 - specRing.nz * specRing.nz));
      positions.push(rx, ry, rz);
      capMasks.push(r === 0 ? 0.32 : 0.0);
      sulcusDepths.push(sulc);
      domainIndices.push(domIdx);
      normals.push(nx2 * xyScale, ny2 * xyScale, specRing.nz);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < ringCount; i++) {
    const iNext = (i + 1) % ringCount;
    for (let r = 0; r < ringSteps - 1; r++) {
      const top0 = sideBase + i * ringSteps + r;
      const bot0 = top0 + 1;
      const top1 = sideBase + iNext * ringSteps + r;
      const bot1 = top1 + 1;
      indices.push(bot0, bot1, top1);
      indices.push(bot0, top1, top0);
    }
  }

  const meshGeo = new BufferGeometry();
  meshGeo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  meshGeo.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  meshGeo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  meshGeo.setAttribute("aCapMask", new Float32BufferAttribute(capMasks, 1));
  meshGeo.setAttribute("aSulcusDepth", new Float32BufferAttribute(sulcusDepths, 1));
  meshGeo.setAttribute("aDomainIndex", new Float32BufferAttribute(domainIndices, 1));
  meshGeo.setIndex(indices);

  return meshGeo;
}

/** Merges simple indexed/non-indexed meshes (position/normal/uv) into 1 draw call. */
function mergeSimpleMeshGeos(geos: BufferGeometry[]): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  for (const g of geos) {
    const posAttr = g.getAttribute("position");
    const normAttr = g.getAttribute("normal");
    const uvAttr = g.getAttribute("uv");
    const idxAttr = g.getIndex();

    for (let i = 0; i < posAttr.count; i++) {
      positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
      if (normAttr) {
        normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
      } else {
        normals.push(0, 1, 0);
      }
      if (uvAttr) {
        uvs.push(uvAttr.getX(i), uvAttr.getY(i));
      } else {
        uvs.push(0.5, 0.5);
      }
    }

    if (idxAttr) {
      for (let i = 0; i < idxAttr.count; i++) {
        indices.push(idxAttr.getX(i) + vertOffset);
      }
    } else {
      for (let i = 0; i < posAttr.count; i++) {
        indices.push(i + vertOffset);
      }
    }
    vertOffset += posAttr.count;
    g.dispose();
  }

  const out = new BufferGeometry();
  out.setAttribute("position", new Float32BufferAttribute(positions, 3));
  out.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  out.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  out.setIndex(indices);
  return out;
}

/** Recessed Bilateral Inner Sub-Cortical Silicon Endocranium keeping longitudinal fissure open. */
function buildSubcorticalEndocraniumGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];

  for (const sign of [-1, 1] as const) {
    const hemi = new SphereGeometry(1, 32, 20);
    const posAttr = hemi.getAttribute("position");
    for (let i = 0; i < posAttr.count; i++) {
      const ux = posAttr.getX(i);
      const uy = posAttr.getY(i);
      const uz = posAttr.getZ(i);
      const halfSpan = (ux + 1) * 0.5;
      const sx = sign * (0.20 + halfSpan * 2.42);
      const sy = -uz * 3.20 + 0.14;
      const wy =
        uy >= 0
          ? Math.max(-0.06, uy * (0.24 + cloudCanopyDomeHeight(sx, sy) * 0.56))
          : uy * 0.28;
      posAttr.setXYZ(i, sx, wy, -sy);
    }
    posAttr.needsUpdate = true;
    hemi.computeVertexNormals();
    parts.push(hemi);
  }

  const subThalamic = new SphereGeometry(1, 24, 14);
  const stPos = subThalamic.getAttribute("position");
  for (let i = 0; i < stPos.count; i++) {
    const ux = stPos.getX(i);
    const uy = stPos.getY(i);
    const uz = stPos.getZ(i);
    stPos.setXYZ(i, ux * 0.58, uy * 0.20 + 0.22, uz * 0.68 - 0.04);
  }
  stPos.needsUpdate = true;
  subThalamic.computeVertexNormals();
  parts.push(subThalamic);

  return mergeSimpleMeshGeos(parts);
}

/**
 * 4 subtle recessed sub-cortical Corpus Callosum photonic arches (`y ≈ 0.22–0.26`)
 * tucked underneath the translucent medial cortex and thalamic cleft (Bucket 0).
 */
function buildCallosalArchesGeometry(): BufferGeometry {
  const zOffsets = [-0.46, -0.14, 0.18, 0.48];
  const tubes = zOffsets.map((wz) => {
    const p0 = new Vector3(-0.82, 0.16, wz);
    const pm = new Vector3(0.0, 0.26, wz);
    const p2 = new Vector3(0.82, 0.16, wz);
    const curve = new CatmullRomCurve3([p0, pm, p2], false, "centripetal", 0.5);
    return new TubeGeometry(curve, 16, 0.016, 8, false);
  });
  return mergeSimpleMeshGeos(tubes);
}

/**
 * Delicate valley-hugging sulcal light-filaments (`r = 0.008`) nestled inside the
 * Central, Parieto-occipital, and Sylvian sulcus canyon floors (Bucket 1).
 */
function buildSulcalFilamentsGeometry(): BufferGeometry {
  const tubes: BufferGeometry[] = [];

  for (const sign of [-1, 1] as const) {
    // Central sulcus filament
    const cPts: Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const sx = sign * (0.42 + (i / 14) * 2.22);
      const sy = centralSulcusY(Math.abs(sx));
      cPts.push(new Vector3(sx, cloudCanopyDomeHeight(sx, sy) + 0.012, -sy));
    }
    tubes.push(new TubeGeometry(new CatmullRomCurve3(cPts, false, "centripetal", 0.5), 20, 0.008, 6, false));

    // Parieto-occipital sulcus filament
    const oPts: Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const sx = sign * (0.32 + (i / 14) * 2.10);
      const sy = occipitalSulcusY(Math.abs(sx));
      oPts.push(new Vector3(sx, cloudCanopyDomeHeight(sx, sy) + 0.012, -sy));
    }
    tubes.push(new TubeGeometry(new CatmullRomCurve3(oPts, false, "centripetal", 0.5), 20, 0.008, 6, false));

    // Sylvian lateral sulcus filament
    const sPts: Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const sy = -1.45 + (i / 12) * 2.45;
      const sx = sign * sylvianSulcusX(sy);
      sPts.push(new Vector3(sx, cloudCanopyDomeHeight(sx, sy) + 0.012, -sy));
    }
    tubes.push(new TubeGeometry(new CatmullRomCurve3(sPts, false, "centripetal", 0.5), 18, 0.008, 6, false));
  }

  return mergeSimpleMeshGeos(tubes);
}

/**
 * Fusiform-octagonal Black-Opal crystal gem (`|sx| <= 0.36, |sy| <= 0.56`) + inset
 * inner bronze-plum star-core geometry recessed cleanly inside the thalamic cleft.
 */
function buildBlackOpalFacetedGemGeometry(): {
  gemGeo: BufferGeometry;
  innerCoreGeo: BufferGeometry;
} {
  const rx = 0.35;
  const rz = 0.54;
  const ringPoint = (angle: number, scale: number, y: number): [number, number, number] => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const diagBoost = 1 - 0.12 * Math.abs(Math.sin(angle * 2));
    return [c * rx * scale * diagBoost, y, s * rz * scale * diagBoost];
  };

  const segments = 8;
  const tablePts: [number, number, number][] = [];
  const starPts: [number, number, number][] = [];
  const girdlePts: [number, number, number][] = [];

  for (let i = 0; i < segments; i++) {
    const aMain = (i / segments) * Math.PI * 2;
    const aHalf = ((i + 0.5) / segments) * Math.PI * 2;
    tablePts.push(ringPoint(aMain, 0.44, 0.132));
    starPts.push(ringPoint(aHalf, 0.74, 0.082));
    girdlePts.push(ringPoint(aMain, 1.0, 0.006));
  }

  const triVerts: number[] = [];
  const pushTri = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number]
  ) => {
    triVerts.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
  };

  const tableCenter: [number, number, number] = [0, 0.132, 0];
  const culetApex: [number, number, number] = [0, -0.115, 0];

  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;
    const t0 = tablePts[i];
    const t1 = tablePts[next];
    const s0 = starPts[i];
    const g0 = girdlePts[i];
    const g1 = girdlePts[next];

    pushTri(tableCenter, t1, t0);
    pushTri(t0, t1, s0);
    pushTri(t0, s0, g0);
    pushTri(t1, g1, s0);
    pushTri(s0, g1, g0);
    pushTri(g0, g1, culetApex);
  }

  const gemGeo = new BufferGeometry();
  gemGeo.setAttribute("position", new Float32BufferAttribute(triVerts, 3));
  gemGeo.computeVertexNormals();

  const innerCoreGeo = gemGeo.clone();
  innerCoreGeo.scale(0.58, 0.58, 0.58);
  innerCoreGeo.computeVertexNormals();

  return { gemGeo, innerCoreGeo };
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
  const insideHemi = new Int8Array(stride * stride);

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
  const waveguideInstRef = useRef<InstancedMesh>(null);
  const packetInstRef = useRef<InstancedMesh>(null);

  // Material refs (imperatively mutated in effects & useFrame — never during render)
  const dieMatRefs = useRef<(ShaderMaterial | null)[]>([]);
  const cerebellumCoreMatRef = useRef<ShaderMaterial>(null);
  const centralCoreInnerMatRef = useRef<ShaderMaterial>(null);
  const centralCoreBackMatRef = useRef<ShaderMaterial>(null);
  const centralCoreFrontMatRef = useRef<ShaderMaterial>(null);
  const endocraniumMatRef = useRef<ShaderMaterial>(null);
  const callosalArchesMatRef = useRef<ShaderMaterial>(null);
  const sulcalFilamentsMatRef = useRef<ShaderMaterial>(null);
  const interposerMatRefs = useRef<(ShaderMaterial | null)[]>([]);
  const waveguideMatRef = useRef<ShaderMaterial>(null);
  const packetMatRef = useRef<ShaderMaterial>(null);
  const canopyMatRef = useRef<ShaderMaterial>(null);
  const constellationPointMatRef = useRef<ShaderMaterial>(null);

  const pointerHoveredDomainRef = useRef<BrainDomainId | null>(null);
  const externalDomainRef = useRef<BrainDomainId | null>(activeDomainId);
  const pointerNdcRef = useRef({ x: 0, y: 0, active: false });
  const dampedRotationRef = useRef(new Vector3(0, 0, 0));
  const animStateRef = useRef({
    scroll: 0,
    diveFade: 0,
    hoverBoost: 0,
    domainHover: new Float32Array(CHIPLET_CONTOURS.length),
  });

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

    // 1. Unified Bi-Hemispheric Crystal Cortex + Tucked Bilateral Cerebellum
    const chiplets = CHIPLET_CONTOURS.map((spec) => {
      const isCerebellum = spec.id === "cerebellum";
      const dieGeo = buildDomedSiliconWaferGeometry({
        contour: spec.contour,
        centroid: spec.centroid,
        depth: isCerebellum ? 0.14 : 0.16,
        domeScale: 1.0,
        baseLift: isCerebellum ? -0.02 : 0.0,
        chamferWidth: isCerebellum ? 0.048 : 0.062,
        maxTriEdge: isCerebellum ? 0.135 : 0.115,
        isCerebellum,
      });
      const accentHex = resolveAccentHex(spec.accent, initialPalette);
      const shaderParams = isCerebellum
        ? createCerebellumCrystalShaderParams({
            maskMap: maskPlaceholder,
            normalMap: normalPlaceholder,
            palette: initialPalette,
          })
        : createCorticalDieShaderParams({
            albedoMap: albedoPlaceholder,
            maskMap: maskPlaceholder,
            normalMap: normalPlaceholder,
            accentHex,
            palette: initialPalette,
          });
      return { spec, dieGeo, accentHex, shaderParams, isCerebellum };
    });

    const cerebellumSpec = CHIPLET_CONTOURS.find((c) => c.id === "cerebellum")!;
    const cerebellumCoreGeo = buildDomedSiliconWaferGeometry({
      contour: cerebellumSpec.contour,
      centroid: cerebellumSpec.centroid,
      depth: 0.12,
      domeScale: 0.90,
      baseLift: -0.035,
      chamferWidth: 0.042,
      maxTriEdge: 0.145,
      isCerebellum: true,
      insetFraction: 0.10,
    });
    const cerebellumCoreShaderParams = createPhotonicRibShaderParams(initialPalette);

    // 2. Recessed Thalamic Jewel Core (Bucket 0 Inner + Bucket 2 BackSide + Bucket 3 FrontSide)
    const coreSaddleY = 0.38;
    const { gemGeo: thalamusCrystalGeo, innerCoreGeo: thalamusInnerCoreGeo } =
      buildBlackOpalFacetedGemGeometry();
    const centralCoreInnerShaderParams = createThalamusInnerCoreShaderParams(initialPalette);
    const centralCoreBackShaderParams = createCentralCoreShaderParams(initialPalette, "back");
    const centralCoreFrontShaderParams = createCentralCoreShaderParams(initialPalette, "front");

    // 2B. Sub-Cortical Endocranium + Recessed Callosal Arches + Valley Sulcal Filaments
    const endocraniumGeo = buildSubcorticalEndocraniumGeometry();
    const endocraniumShaderParams = createEndocraniumShaderParams(initialPalette);
    const callosalArchesGeo = buildCallosalArchesGeometry();
    const callosalArchesShaderParams = createPhotonicRibShaderParams(initialPalette);
    const sulcalFilamentsGeo = buildSulcalFilamentsGeometry();
    const sulcalFilamentsShaderParams = createSulcalFilamentShaderParams(initialPalette);

    // 3. 4 Split-Hemisphere Domed Translucent Crystal Glass Interposers (flush at scroll 0)
    const interposers = INTERPOSER_CONTOURS.map((spec) => {
      const geo = buildDomedSiliconWaferGeometry({
        contour: spec.contour,
        centroid: spec.contour.points[0] ?? [0, 0],
        depth: spec.thickness,
        domeScale: spec.tier === "A" ? 1.03 : 1.06,
        chamferWidth: 0.036,
        maxTriEdge: 0.2,
        isInterposer: true,
      });
      const layerPhase = spec.tier === "A" ? 0.0 : 0.5;
      const shaderParams = createInterposerGlassShaderParams({
        maskMap: maskPlaceholder,
        layerPhase,
        palette: initialPalette,
      });
      return { spec, geo, shaderParams };
    });

    // 4. Delam-Gated Vertical TSV Waveguides & Bidirectional Optical Packets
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

    // 5. Split-Hemisphere Canopy & Sparse Jewel-Toned Synaptic Glints
    const canopyGeo = buildSplitDomedCanopyGeometry(56);
    const canopyShaderParams = createCloudCanopyShaderParams({
      canopyMap: canopyPlaceholder,
      palette: initialPalette,
    });

    const sparseNodes = GYRI_CLOUD_NODES.filter(
      (n, idx) => n.coreProximity < 0.82 && idx % 3 === 0
    );
    const nodeCount = sparseNodes.length;
    const constellationPointsGeo = new BufferGeometry();
    const ptPositions = new Float32Array(nodeCount * 3);
    const ptAccents = new Float32Array(nodeCount);
    const ptDomains = new Float32Array(nodeCount);
    const ptScales = new Float32Array(nodeCount);
    const ptCoreProx = new Float32Array(nodeCount);
    const ptGyriPhase = new Float32Array(nodeCount);

    for (let i = 0; i < nodeCount; i++) {
      const n = sparseNodes[i];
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

    return {
      coreSaddleY,
      albedoPlaceholder,
      maskPlaceholder,
      normalPlaceholder,
      canopyPlaceholder,
      chiplets,
      cerebellumCoreGeo,
      cerebellumCoreShaderParams,
      thalamusCrystalGeo,
      thalamusInnerCoreGeo,
      centralCoreInnerShaderParams,
      centralCoreBackShaderParams,
      centralCoreFrontShaderParams,
      endocraniumGeo,
      endocraniumShaderParams,
      callosalArchesGeo,
      callosalArchesShaderParams,
      sulcalFilamentsGeo,
      sulcalFilamentsShaderParams,
      interposers,
      waveguideGeo,
      waveguideShaderParams,
      packetGeo,
      packetShaderParams,
      canopyGeo,
      canopyShaderParams,
      constellationPointsGeo,
      constellationPointShaderParams,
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
            if (dieMat.uniforms.uAlbedoMap) {
              dieMat.uniforms.uAlbedoMap.value = albedoTex;
            }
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
      }
      sceneSpecs.cerebellumCoreGeo.dispose();
      sceneSpecs.thalamusCrystalGeo.dispose();
      sceneSpecs.thalamusInnerCoreGeo.dispose();
      sceneSpecs.endocraniumGeo.dispose();
      sceneSpecs.callosalArchesGeo.dispose();
      sceneSpecs.sulcalFilamentsGeo.dispose();

      for (const inter of sceneSpecs.interposers) {
        inter.geo.dispose();
      }

      sceneSpecs.waveguideGeo.dispose();
      sceneSpecs.packetGeo.dispose();
      sceneSpecs.canopyGeo.dispose();
      sceneSpecs.constellationPointsGeo.dispose();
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
        if (!dieMat) continue;
        const u = dieMat.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uQuaternary.value.set(p.quaternary);
        if (u.uAccent) u.uAccent.value.set(hex);
        if (u.uTertiary) u.uTertiary.value.set(p.tertiary);
        if (u.uQuinary) u.uQuinary.value.set(p.quinary);
        if (u.uSurface) u.uSurface.value.set(p.surfaceColor);
        if (u.uBoard) u.uBoard.value.set(p.boardColor);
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

      if (endocraniumMatRef.current) {
        const u = endocraniumMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uSurface.value.set(p.surfaceColor);
        u.uBoard.value.set(p.boardColor);
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
      }
      for (const ribMat of [
        callosalArchesMatRef.current,
        cerebellumCoreMatRef.current,
        sulcalFilamentsMatRef.current,
      ]) {
        if (!ribMat) continue;
        const u = ribMat.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
      }

      for (let i = 0; i < INTERPOSER_CONTOURS.length; i++) {
        const interMat = interposerMatRefs.current[i];
        if (!interMat) continue;
        const u = interMat.uniforms;
        u.uIsLight.value = isLightVal;
        u.uBoard.value.set(p.boardColor);
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
        u.uQuaternary.value.set(p.quaternary);
        u.uQuinary.value.set(p.quinary);
      }

      const targetBlending = p.isLight ? NormalBlending : AdditiveBlending;
      for (const mat of [
        waveguideMatRef.current,
        packetMatRef.current,
        constellationPointMatRef.current,
        sulcalFilamentsMatRef.current,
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

      if (canopyMatRef.current) {
        canopyMatRef.current.uniforms.uIsLight.value = isLightVal;
        canopyMatRef.current.uniforms.uSecondary.value.set(p.secondary);
        canopyMatRef.current.uniforms.uQuaternary.value.set(p.quaternary);
        canopyMatRef.current.uniforms.uQuinary.value.set(p.quinary);
      }

      invalidate();
    };

    syncUniforms();
    return subscribeThemePalette(syncUniforms);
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

  // ── Consolidated `useFrame` 5-Plane Parallax & 5-Bucket Shader Tick ──────

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const elapsed = reducedMotion ? 2.1 : state.clock.elapsedTime;
    const anim = animStateRef.current;
    const dive = getTransientDiveState();

    const activeDomain = pointerHoveredDomainRef.current ?? externalDomainRef.current;
    const activeDomainIdx = activeDomain ? DOMAIN_INDEX_MAP[activeDomain] : -1;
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
    const dorsalVisible = diveFade < 0.96;
    const hoverLift = activeDomain && !reducedMotion && diveFade < 0.4 ? 0.06 : 0;
    const delam = Math.max(0, Math.min(1, s * 1.65));

    const ySiliconBase = -s * 0.45 * 0.24;
    const yInterA = 0.045 + s * 0.95 * 0.72 + hoverLift * 0.45;
    const yInterB = 0.075 + s * 1.25 * 0.94 + hoverLift * 0.75;
    const yCloud = 0.105 + s * 1.45 * 1.12 + hoverLift * 0.95;

    if (siliconBaseGroupRef.current) {
      siliconBaseGroupRef.current.visible = dorsalVisible;
      siliconBaseGroupRef.current.position.y = ySiliconBase;
    }
    if (interposerAGroupRef.current) {
      interposerAGroupRef.current.visible = dorsalVisible && s > 0.015;
      interposerAGroupRef.current.position.y = yInterA;
    }
    if (interposerBGroupRef.current) {
      interposerBGroupRef.current.visible = dorsalVisible && s > 0.015;
      interposerBGroupRef.current.position.y = yInterB;
    }
    if (cloudGroupRef.current) {
      cloudGroupRef.current.visible = dorsalVisible;
      cloudGroupRef.current.position.y = yCloud;
    }
    if (waveguideInstRef.current) {
      waveguideInstRef.current.visible = dorsalVisible && delam > 0.04;
    }
    if (packetInstRef.current) {
      packetInstRef.current.visible = dorsalVisible && delam > 0.04;
    }
    if (coreCrystalRef.current) {
      coreCrystalRef.current.visible = dorsalVisible && diveFade < 0.94;
      if (!reducedMotion && dorsalVisible) {
        coreCrystalRef.current.position.y = sceneSpecs.coreSaddleY + Math.sin(elapsed * 2.2) * 0.008;
      }
    }
    if (!dorsalVisible) return;

    const dieTopWorldY = ySiliconBase + 0.16;
    const rmVal = reducedMotion ? 1 : 0;

    if (waveguideMatRef.current) {
      waveguideMatRef.current.uniforms.uDieBaseY.value = dieTopWorldY;
      waveguideMatRef.current.uniforms.uCloudBaseY.value = yCloud;
      waveguideMatRef.current.uniforms.uTime.value = elapsed;
      waveguideMatRef.current.uniforms.uDelam.value = delam;
      waveguideMatRef.current.uniforms.uDiveFade.value = diveFade;
    }
    if (packetMatRef.current) {
      const clock = sampleSymphonyClock();
      packetMatRef.current.uniforms.uDieBaseY.value = dieTopWorldY;
      packetMatRef.current.uniforms.uCloudBaseY.value = yCloud;
      packetMatRef.current.uniforms.uTime.value = elapsed;
      packetMatRef.current.uniforms.uDelam.value = delam;
      packetMatRef.current.uniforms.uMusicalBarPos.value = reducedMotion
        ? 0.25
        : clock.barPos;
      packetMatRef.current.uniforms.uBeatFlash.value = reducedMotion
        ? 0.2
        : clock.downbeatEnvelope;
      packetMatRef.current.uniforms.uDiveFade.value = diveFade;
    }

    for (const coreMat of [
      centralCoreInnerMatRef.current,
      centralCoreBackMatRef.current,
      centralCoreFrontMatRef.current,
    ]) {
      if (!coreMat) continue;
      coreMat.uniforms.uTime.value = elapsed;
      coreMat.uniforms.uHoverBoost.value = anim.hoverBoost;
      coreMat.uniforms.uDiveFade.value = diveFade;
      coreMat.uniforms.uReducedMotion.value = rmVal;
    }
    for (const structMat of [
      endocraniumMatRef.current,
      callosalArchesMatRef.current,
      cerebellumCoreMatRef.current,
      sulcalFilamentsMatRef.current,
    ]) {
      if (!structMat) continue;
      structMat.uniforms.uTime.value = elapsed;
      structMat.uniforms.uHoverBoost.value = anim.hoverBoost;
      structMat.uniforms.uDiveFade.value = diveFade;
      structMat.uniforms.uReducedMotion.value = rmVal;
    }

    const interposerDelam = Math.min(1, delam + anim.hoverBoost * 0.12);
    for (let i = 0; i < INTERPOSER_CONTOURS.length; i++) {
      const interMat = interposerMatRefs.current[i];
      if (!interMat) continue;
      interMat.uniforms.uTime.value = elapsed;
      interMat.uniforms.uHoverBoost.value = anim.hoverBoost;
      interMat.uniforms.uDelam.value = interposerDelam;
      interMat.uniforms.uDiveFade.value = diveFade;
      interMat.uniforms.uReducedMotion.value = rmVal;
    }

    if (canopyMatRef.current) {
      canopyMatRef.current.uniforms.uTime.value = elapsed;
      canopyMatRef.current.uniforms.uDelam.value = delam;
      canopyMatRef.current.uniforms.uDiveFade.value = diveFade;
    }
    if (constellationPointMatRef.current) {
      const u = constellationPointMatRef.current.uniforms;
      u.uTime.value = elapsed;
      u.uPixelRatio.value = state.viewport.dpr;
      u.uActiveDomain.value = activeDomainIdx;
      u.uDiveFade.value = diveFade;
    }

    for (let i = 0; i < CHIPLET_CONTOURS.length; i++) {
      const isCerebellum = CHIPLET_CONTOURS[i].id === "cerebellum";
      const isSelected = isCerebellum
        ? activeDomain === "occipital"
        : activeDomain !== null;
      const targetHover = isSelected ? 1 : 0;
      const currentHover = reducedMotion
        ? targetHover
        : anim.domainHover[i] +
          (targetHover - anim.domainHover[i]) * Math.min(1, delta * 9);
      anim.domainHover[i] = currentHover;

      const dieMat = dieMatRefs.current[i];
      if (!dieMat) continue;
      dieMat.uniforms.uTime.value = elapsed;
      dieMat.uniforms.uHover.value = currentHover;
      dieMat.uniforms.uDiveFade.value = diveFade;
      dieMat.uniforms.uReducedMotion.value = rmVal;
      if (dieMat.uniforms.uActiveDomain) {
        dieMat.uniforms.uActiveDomain.value = activeDomainIdx;
      }
    }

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

  // ── Continuous Cortical Domain Pointer & Click Routing ───────────────────

  const resolveDomainFromHit = (
    e: ThreeEvent<PointerEvent | MouseEvent>,
    isCerebellum: boolean
  ): BrainDomainId => {
    if (isCerebellum) return "occipital";
    if (rootGroupRef.current) {
      rootGroupRef.current.worldToLocal(TMP_HIT.copy(e.point));
      return classifyCorticalDomain(TMP_HIT.x, -TMP_HIT.z);
    }
    return "parietal";
  };

  const handleSurfaceMove =
    (isCerebellum: boolean) => (e: ThreeEvent<PointerEvent>) => {
      if (getTransientDiveState().continuousStop > 0.55) return;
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
      if (getTransientDiveState().continuousStop > 0.55) return;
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

  const interposersTierA = sceneSpecs.interposers
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => item.spec.tier === "A");
  const interposersTierB = sceneSpecs.interposers
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => item.spec.tier === "B");

  return (
    <group ref={rootGroupRef}>
      <group ref={siliconBaseGroupRef} name="plane-1-cyber-cortex-crystal">
        {/* Bucket 0 (renderOrder=0, opaque): Recessed Endocranium, Callosal Arches, Cerebellar Core & Thalamus Inner Core */}
        <mesh geometry={sceneSpecs.endocraniumGeo} renderOrder={0}>
          <shaderMaterial
            ref={endocraniumMatRef}
            args={[sceneSpecs.endocraniumShaderParams]}
          />
        </mesh>
        <mesh geometry={sceneSpecs.callosalArchesGeo} renderOrder={0}>
          <shaderMaterial
            ref={callosalArchesMatRef}
            args={[sceneSpecs.callosalArchesShaderParams]}
          />
        </mesh>
        <mesh
          geometry={sceneSpecs.cerebellumCoreGeo}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={0}
        >
          <shaderMaterial
            ref={cerebellumCoreMatRef}
            args={[sceneSpecs.cerebellumCoreShaderParams]}
          />
        </mesh>

        {/* Bucket 1 (renderOrder=1): Valley-Hugging Sulcal Light-Filaments */}
        <mesh geometry={sceneSpecs.sulcalFilamentsGeo} renderOrder={1}>
          <shaderMaterial
            ref={sulcalFilamentsMatRef}
            args={[sceneSpecs.sulcalFilamentsShaderParams]}
          />
        </mesh>

        {/* Recessed Thalamic Crystal Gem (Bucket 0 Inner Core + Bucket 2 BackSide + Bucket 3 FrontSide) */}
        <group ref={coreCrystalRef} position={[0, sceneSpecs.coreSaddleY, -0.04]}>
          <mesh geometry={sceneSpecs.thalamusInnerCoreGeo} renderOrder={0}>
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

        {/* Bucket 2 (cerebellum FrontSide=2 behind overhanging occipital) & Bucket 3 (left/right crystal hemispheres=3) */}
        {sceneSpecs.chiplets.map((chiplet, index) => (
          <mesh
            key={chiplet.spec.id}
            geometry={chiplet.dieGeo}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={chiplet.isCerebellum ? 2 : 3}
            onPointerMove={handleSurfaceMove(chiplet.isCerebellum)}
            onPointerOut={handleSurfaceOut}
            onClick={handleSurfaceClick(chiplet.isCerebellum)}
          >
            <shaderMaterial
              ref={(el) => {
                dieMatRefs.current[index] = el;
              }}
              args={[chiplet.shaderParams]}
            />
          </mesh>
        ))}
      </group>

      {/* Bucket 1 (renderOrder=1): Delam-Gated Vertical TSV Waveguides */}
      <instancedMesh
        ref={waveguideInstRef}
        args={[sceneSpecs.waveguideGeo, undefined, TSV_PADS.length]}
        frustumCulled={false}
        renderOrder={1}
      >
        <shaderMaterial
          ref={waveguideMatRef}
          args={[sceneSpecs.waveguideShaderParams]}
        />
      </instancedMesh>

      {/* Bucket 4 (renderOrder=4): Bidirectional TSV Optical Packets */}
      <instancedMesh
        ref={packetInstRef}
        args={[sceneSpecs.packetGeo, undefined, PACKET_COUNT]}
        frustumCulled={false}
        renderOrder={4}
      >
        <shaderMaterial
          ref={packetMatRef}
          args={[sceneSpecs.packetShaderParams]}
        />
      </instancedMesh>

      {/* Bucket 3 (renderOrder=3): Split Left & Right Hemisphere Glass Interposers */}
      <group
        ref={interposerAGroupRef}
        position={[0, 0.045, 0]}
        name="plane-3a-split-interposers"
      >
        {interposersTierA.map(({ item, idx }) => (
          <mesh
            key={item.spec.id}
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
        ))}
      </group>

      <group
        ref={interposerBGroupRef}
        position={[0, 0.075, 0]}
        name="plane-3b-split-interposers"
      >
        {interposersTierB.map(({ item, idx }) => (
          <mesh
            key={item.spec.id}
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
        ))}
      </group>

      {/* Bucket 4 (renderOrder=5): Split-Hemisphere Canopy & Sparse Jewel-Toned Synaptic Glints */}
      <group ref={cloudGroupRef} position={[0, 0.105, 0]} name="plane-4-gyri-point-cloud">
        <mesh geometry={sceneSpecs.canopyGeo} renderOrder={5}>
          <shaderMaterial
            ref={canopyMatRef}
            args={[sceneSpecs.canopyShaderParams]}
          />
        </mesh>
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
