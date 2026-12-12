"use client";

// ── Cyber-Brain v2 Multi-Plane 3D Stack & 1,800-Node Volumetric Gyri Cloud ─
// Named `three` imports only. Zero dynamic PointLights; 100% React 19 Compiler
// safe (imperative uniform updates happen strictly through material refs).

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { damp, damp3 } from "maath/easing";
import { useEffect, useMemo, useRef } from "react";
import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LineBasicMaterial,
  LinearSRGBColorSpace,
  Matrix4,
  MeshBasicMaterial,
  RingGeometry,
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
  MEDIAL_RAIL_X,
  TSV_PADS,
  cloudCanopyDomeHeight,
  pointInPolygon,
  polygonEdgeDistance,
  seededRandom,
  type ClosedBezierContour,
  type Point2D,
} from "./brainContours";
import {
  createCentralCoreShaderParams,
  createCloudCanopyShaderParams,
  createCloudConstellationPointShaderParams,
  createCorticalDieShaderParams,
  createEndocraniumShaderParams,
  createInterposerGlassShaderParams,
  createOpalMeniscusShaderParams,
  createPhotonicRibShaderParams,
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

// ── Spike-Free Conforming 3D Domed Silicon Wafer & Faceted Gem Builders ─────

function signedArea2D(pts: readonly Point2D[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area * 0.5;
}

/**
 * Resamples a closed 2D contour into well-conditioned CCW segments bounded
 * strictly within `[minSpacing, maxEdge]` so boundary and interior triangulation
 * remain 1:1 watermarked without miter spikes or T-junctions.
 */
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

  // Split any rare boundary edge longer than maxEdge so Red-Green interior splits never fracture the boundary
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
 * Builds a conforming manifold 3D domed wafer (`meshGeo`) and clean closed
 * perimeter loop (`edgeGeo`) directly from the resampled 2D contour—zero
 * `ExtrudeGeometry` bevel-miter explosions and zero T-junction seams.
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
}): { meshGeo: BufferGeometry; edgeGeo: BufferGeometry } {
  const {
    contour,
    centroid,
    depth,
    domeScale,
    baseLift = 0,
    chamferWidth,
    maxTriEdge,
    isInterposer = false,
  } = opts;
  const cleanRing = resampleClosedPolygon(contour.points, 0.055, maxTriEdge * 0.85);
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
        // 2 split edges: rotate so the single unsplit edge is (p2, p0)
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

  const evalTopZ = (sx: number, sy: number): number => {
    const edgeDist = polygonEdgeDistance([sx, sy], cleanRing);
    const tEdge = Math.max(0, Math.min(1, edgeDist / Math.max(0.008, chamferWidth)));
    const smoothChamfer = tEdge * tEdge * (3 - 2 * tEdge);
    return baseLift + depth * (0.82 + 0.18 * smoothChamfer) + cloudCanopyDomeHeight(sx, sy) * domeScale;
  };

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const capMasks: number[] = [];
  const indices: number[] = [];

  // 1. Top Cap Vertices with analytical dome normals & full capMask = 1.0 even on steep frontal slopes
  const eps = 0.012;
  for (let i = 0; i < verts2D.length; i++) {
    const [sx, sy] = verts2D[i];
    const sz = evalTopZ(sx, sy);
    positions.push(sx, sy, sz);
    capMasks.push(1.0);
    uvs.push(
      (sx + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN,
      (sy + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN
    );

    const dzdx = (cloudCanopyDomeHeight(sx + eps, sy) - cloudCanopyDomeHeight(sx - eps, sy)) * (domeScale / (2 * eps));
    const dzdy = (cloudCanopyDomeHeight(sx, sy + eps) - cloudCanopyDomeHeight(sx, sy - eps)) * (domeScale / (2 * eps));
    const nx = -dzdx;
    const ny = -dzdy;
    const nz = 1.0;
    const invLen = 1 / Math.hypot(nx, ny, nz);
    normals.push(nx * invLen, ny * invLen, nz * invLen);
  }

  for (const [ia, ib, ic] of tris) {
    indices.push(ia, ib, ic);
  }

  // 2. Rounded Anatomical Margin & Ventral Undercut Skirt (4 rings on cortex, 2 rings on thin interposers)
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

    // Outward 2D normal for CCW contour = (dy, -dx)
    const nxRaw = dy1 / l1 + dy2 / l2;
    const nyRaw = -(dx1 / l1 + dx2 / l2);
    const nLen = Math.max(1e-5, Math.hypot(nxRaw, nyRaw));
    const nx2 = nxRaw / nLen;
    const ny2 = nyRaw / nLen;

    const topZ = evalTopZ(curr[0], curr[1]);
    const u = (curr[0] + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN;
    const v = (curr[1] + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN;

    for (let r = 0; r < ringSteps; r++) {
      const specRing = skirtRings[r];
      const rx = curr[0] + (centroid[0] - curr[0]) * specRing.insetFrac;
      const ry = curr[1] + (centroid[1] - curr[1]) * specRing.insetFrac;
      const rz = topZ + specRing.zOffset;

      const xyScale = Math.sqrt(Math.max(0.05, 1 - specRing.nz * specRing.nz));
      positions.push(rx, ry, rz);
      capMasks.push(r === 0 ? 0.32 : 0.0);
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
  meshGeo.setIndex(indices);

  // 3. Clean Closed 3D Perimeter Rim Line (zero interior triangle streaks)
  const edgePositions = new Float32Array(ringCount * 6);
  for (let i = 0; i < ringCount; i++) {
    const a = cleanRing[i];
    const b = cleanRing[(i + 1) % ringCount];
    const az = evalTopZ(a[0], a[1]) + 0.0025;
    const bz = evalTopZ(b[0], b[1]) + 0.0025;
    edgePositions[i * 6] = a[0];
    edgePositions[i * 6 + 1] = a[1];
    edgePositions[i * 6 + 2] = az;
    edgePositions[i * 6 + 3] = b[0];
    edgePositions[i * 6 + 4] = b[1];
    edgePositions[i * 6 + 5] = bz;
  }
  const edgeGeo = new BufferGeometry();
  edgeGeo.setAttribute("position", new Float32BufferAttribute(edgePositions, 3));

  return { meshGeo, edgeGeo };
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

/** Builds a dome-conforming 3D longitudinal fissure rail along `z ∈ [zStart, zEnd]`. */
function buildCurvedFissureRailGeo(zStart: number, zEnd: number): BufferGeometry {
  const pts: Vector3[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const wz = zStart + (zEnd - zStart) * t;
    const wy = cloudCanopyDomeHeight(MEDIAL_RAIL_X, -wz) + 0.085;
    pts.push(new Vector3(0, wy, wz));
  }
  const curve = new CatmullRomCurve3(pts, false, "centripetal", 0.5);
  return new TubeGeometry(curve, 24, 0.011, 8, false);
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
      // Map u in [-1, 1] -> [0, 1] across each bilateral hemisphere (`|sx| >= 0.22`)
      const halfSpan = (ux + 1) * 0.5;
      const sx = sign * (0.22 + halfSpan * 2.46);
      const sy = -uz * 3.24 + 0.14;
      const wy =
        uy >= 0
          ? Math.max(-0.08, uy * (0.22 + cloudCanopyDomeHeight(sx, sy) * 0.54))
          : uy * 0.30;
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
    stPos.setXYZ(i, ux * 0.72, uy * 0.22 + 0.22, uz * 0.76 - 0.04);
  }
  stPos.needsUpdate = true;
  subThalamic.computeVertexNormals();
  parts.push(subThalamic);

  const cerebellarCore = new SphereGeometry(1, 28, 16);
  const cbPos = cerebellarCore.getAttribute("position");
  for (let i = 0; i < cbPos.count; i++) {
    const ux = cbPos.getX(i);
    const uy = cbPos.getY(i);
    const uz = cbPos.getZ(i);
    const sx = ux * 1.48;
    const sy = -uz * 0.44 - 3.92;
    const wy = uy >= 0 ? uy * 0.22 - 0.04 : uy * 0.26 - 0.08;
    cbPos.setXYZ(i, sx, wy, -sy);
  }
  cbPos.needsUpdate = true;
  cerebellarCore.computeVertexNormals();
  parts.push(cerebellarCore);

  return mergeSimpleMeshGeos(parts);
}

/** 12 curved 3D photonic bridge ribs spanning sulcal clefts, corpus callosum & cerebellar peduncles. */
function buildPhotonicBridgeRibsGeometry(): BufferGeometry {
  const ribDefs: [number, number, number, number, number][] = [
    // Corpus callosum left <-> right arches across central fissure
    [-1.15, -2.15, 1.15, -2.15, -0.06],
    [-1.08, -1.25, 1.08, -1.25, -0.02],
    [-1.08, 1.05, 1.08, 1.05, -0.02],
    [-1.12, 2.05, 1.12, 2.05, -0.06],
    // Central & occipital sulcal bridges (bilateral)
    [0.95, -1.35, 1.35, -0.82, 0.0],
    [-0.95, -1.35, -1.35, -0.82, 0.0],
    [0.85, 1.45, 1.25, 2.08, 0.0],
    [-0.85, 1.45, -1.25, 2.08, 0.0],
    // Cerebello-occipital peduncle arches descending to tucked 3D cerebellum
    [0.45, 2.85, 0.58, 3.92, -0.14],
    [-0.45, 2.85, -0.58, 3.92, -0.14],
    [1.08, 2.72, 1.22, 3.85, -0.16],
    [-1.08, 2.72, -1.22, 3.85, -0.16],
  ];

  const tubes = ribDefs.map(([x0, z0, x1, z1, archBias]) => {
    const p0 = new Vector3(x0, cloudCanopyDomeHeight(x0, -z0) * 0.68 - 0.05 + archBias, z0);
    const p2 = new Vector3(x1, cloudCanopyDomeHeight(x1, -z1) * 0.68 - 0.05 + archBias, z1);
    const xm = (x0 + x1) * 0.5;
    const zm = (z0 + z1) * 0.5;
    const pm = new Vector3(xm, cloudCanopyDomeHeight(xm, -zm) * 0.78 + 0.06 + archBias, zm);
    const curve = new CatmullRomCurve3([p0, pm, p2], false, "centripetal", 0.5);
    return new TubeGeometry(curve, 18, 0.024, 8, false);
  });

  return mergeSimpleMeshGeos(tubes);
}

/** Anatomical Black-Opal outer crystal meniscus conforming tightly to cortical chiplets + cerebellum. */
function buildOuterMeniscusShellGeometry(): BufferGeometry {
  const shells: BufferGeometry[] = [];

  for (const c of CHIPLET_CONTOURS) {
    if (c.id === "hub-callosum") continue;
    const isCerebellum = c.id === "brainstem-uplink";
    const { meshGeo, edgeGeo } = buildDomedSiliconWaferGeometry({
      contour: c.contour,
      centroid: c.centroid,
      depth: isCerebellum ? 0.14 : 0.13,
      domeScale: 1.03,
      baseLift: isCerebellum ? -0.17 : 0.055,
      chamferWidth: 0.085,
      maxTriEdge: 0.22,
    });
    edgeGeo.dispose();
    meshGeo.rotateX(-Math.PI / 2);
    shells.push(meshGeo);
  }

  return mergeSimpleMeshGeos(shells);
}

/**
 * Builds the precision 8-fold brilliant-cut Black-Opal silicon diamond gem
 * with faceted table/crown/girdle/pavilion, crown ridge wireframe, and octagonal bezel.
 */
function buildBlackOpalFacetedGemGeometry(): {
  gemGeo: BufferGeometry;
  ridgeGeo: BufferGeometry;
  bezelRingGeo: BufferGeometry;
  bezelEdgeGeo: BufferGeometry;
} {
  const rx = 0.44;
  const rz = 0.46;
  const ringPoint = (angle: number, scale: number, y: number): [number, number, number] => {
    // Super-octagonal radial profile aligning 45° diamond axes with `hub-callosum`
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const diagBoost = 1 - 0.14 * Math.abs(Math.sin(angle * 2));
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
    const sPrev = starPts[(i - 1 + segments) % segments];
    const g0 = girdlePts[i];
    const g1 = girdlePts[next];

    // Flat top octagonal table (CCW viewed from +Y -> -Z crosses to +X -> upward normal)
    pushTri(tableCenter, t1, t0);
    // Star crown facet
    pushTri(t0, t1, s0);
    // Upper kite facet corners
    pushTri(t0, s0, g0);
    pushTri(t1, g1, s0);
    // Outer girdle crown triangle
    pushTri(s0, g1, g0);
    // Lower pavilion facet to culet
    pushTri(g0, g1, culetApex);
    void sPrev;
  }

  const gemGeo = new BufferGeometry();
  gemGeo.setAttribute("position", new Float32BufferAttribute(triVerts, 3));
  gemGeo.computeVertexNormals();

  // Sharp facet ridge lines along crown & table edges
  const ridgeSegs: number[] = [];
  const pushEdge = (a: [number, number, number], b: [number, number, number]) => {
    ridgeSegs.push(a[0], a[1] + 0.002, a[2], b[0], b[1] + 0.002, b[2]);
  };
  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;
    pushEdge(tablePts[i], tablePts[next]);
    pushEdge(girdlePts[i], girdlePts[next]);
    pushEdge(tablePts[i], starPts[i]);
    pushEdge(tablePts[next], starPts[i]);
    pushEdge(starPts[i], girdlePts[i]);
    pushEdge(starPts[i], girdlePts[next]);
  }
  const ridgeGeo = new BufferGeometry();
  ridgeGeo.setAttribute("position", new Float32BufferAttribute(ridgeSegs, 3));

  const bezelRingGeo = new RingGeometry(0.45, 0.525, 8, 1);
  bezelRingGeo.rotateX(-Math.PI / 2);

  const bezelSegs: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2 + Math.PI / 8;
    const a1 = (((i + 1) % segments) / segments) * Math.PI * 2 + Math.PI / 8;
    for (const r of [0.45, 0.525]) {
      bezelSegs.push(
        Math.cos(a0) * r,
        0.002,
        Math.sin(a0) * r,
        Math.cos(a1) * r,
        0.002,
        Math.sin(a1) * r
      );
    }
  }
  const bezelEdgeGeo = new BufferGeometry();
  bezelEdgeGeo.setAttribute("position", new Float32BufferAttribute(bezelSegs, 3));

  return { gemGeo, ridgeGeo, bezelRingGeo, bezelEdgeGeo };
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
  const gemRidgeMatRef = useRef<LineBasicMaterial>(null);
  const bezelRingMatRef = useRef<MeshBasicMaterial>(null);
  const bezelEdgeMatRef = useRef<LineBasicMaterial>(null);
  const endocraniumMatRef = useRef<ShaderMaterial>(null);
  const bridgeRibsMatRef = useRef<ShaderMaterial>(null);
  const meniscusMatRef = useRef<ShaderMaterial>(null);
  const twinRailMatRefs = useRef<(MeshBasicMaterial | null)[]>([]);
  const interposerMatRefs = useRef<(ShaderMaterial | null)[]>([]);
  const interposerEdgeMatRefs = useRef<(LineBasicMaterial | null)[]>([]);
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

    // 1. Stratum 0: 10 Spike-Free Sculpted ~5x High-Arch 3D Cortical Lobes + Tucked Cerebellum
    const chiplets = CHIPLET_CONTOURS.map((spec) => {
      const dieDepth =
        spec.id === "hub-callosum" ? 0.13 : spec.id === "brainstem-uplink" ? 0.19 : 0.17;
      const baseLift = spec.id === "brainstem-uplink" ? -0.22 : 0;
      const { meshGeo: dieGeo, edgeGeo } = buildDomedSiliconWaferGeometry({
        contour: spec.contour,
        centroid: spec.centroid,
        depth: dieDepth,
        domeScale: 1.0,
        baseLift,
        chamferWidth: 0.056,
        maxTriEdge: 0.15,
      });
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

    // 2. Recessed Thalamic Saddle Gem + Bezel + Curved Dome-Conforming Fissure Rails
    const coreSaddleY = cloudCanopyDomeHeight(0, 0.04) + 0.14;
    const {
      gemGeo: thalamusCrystalGeo,
      ridgeGeo: gemRidgeGeo,
      bezelRingGeo: coreApertureGeo,
      bezelEdgeGeo,
    } = buildBlackOpalFacetedGemGeometry();
    const anteriorRailGeo = buildCurvedFissureRailGeo(-3.45, -1.12);
    const posteriorRailGeo = buildCurvedFissureRailGeo(1.06, 3.35);
    const centralCoreShaderParams = createCentralCoreShaderParams(initialPalette);

    // 2B. Unifying 3D Volume Elements: Recessed Sub-Cortical Endocranium + 12 Photonic Bridge Ribs + Black-Opal Meniscus
    const endocraniumGeo = buildSubcorticalEndocraniumGeometry();
    const endocraniumShaderParams = createEndocraniumShaderParams(initialPalette);
    const bridgeRibsGeo = buildPhotonicBridgeRibsGeometry();
    const bridgeRibsShaderParams = createPhotonicRibShaderParams(initialPalette);
    const meniscusShellGeo = buildOuterMeniscusShellGeometry();
    const meniscusShaderParams = createOpalMeniscusShaderParams(initialPalette);

    // 3. 4 Split-Hemisphere Domed Translucent Crystal Glass Interposers (flush at scroll 0)
    const interposers = INTERPOSER_CONTOURS.map((spec) => {
      const { meshGeo: geo, edgeGeo } = buildDomedSiliconWaferGeometry({
        contour: spec.contour,
        centroid: spec.contour.points[0] ?? [0, 0],
        depth: spec.thickness,
        domeScale: spec.tier === "A" ? 1.03 : 1.06,
        chamferWidth: 0.036,
        maxTriEdge: 0.2,
        isInterposer: true,
      });
      const layerPhase = spec.tier === "A" ? 0.0 : 0.5;
      const rimHex =
        spec.tier === "A" ? initialPalette.tertiary : initialPalette.secondary;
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

    // 5. Split-Hemisphere Canopy & Sparse ~30% Jewel-Toned Synaptic Glints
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
      initialPrimaryHex: initialPalette.primary,
      initialSecondaryHex: initialPalette.secondary,
      initialBoardHex: initialPalette.boardColor,
      coreSaddleY,
      albedoPlaceholder,
      maskPlaceholder,
      normalPlaceholder,
      canopyPlaceholder,
      chiplets,
      thalamusCrystalGeo,
      gemRidgeGeo,
      coreApertureGeo,
      bezelEdgeGeo,
      anteriorRailGeo,
      posteriorRailGeo,
      centralCoreShaderParams,
      endocraniumGeo,
      endocraniumShaderParams,
      bridgeRibsGeo,
      bridgeRibsShaderParams,
      meniscusShellGeo,
      meniscusShaderParams,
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
      sceneSpecs.gemRidgeGeo.dispose();
      sceneSpecs.coreApertureGeo.dispose();
      sceneSpecs.bezelEdgeGeo.dispose();
      sceneSpecs.anteriorRailGeo.dispose();
      sceneSpecs.posteriorRailGeo.dispose();
      sceneSpecs.endocraniumGeo.dispose();
      sceneSpecs.bridgeRibsGeo.dispose();
      sceneSpecs.meniscusShellGeo.dispose();

      for (const inter of sceneSpecs.interposers) {
        inter.geo.dispose();
        inter.edgeGeo.dispose();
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
        if (dieMat) {
          dieMat.uniforms.uAccent.value.set(hex);
          dieMat.uniforms.uPrimary.value.set(p.primary);
          dieMat.uniforms.uSecondary.value.set(p.secondary);
          dieMat.uniforms.uTertiary.value.set(p.tertiary);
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
        u.uSurface.value.set(p.surfaceColor);
        u.uBoard.value.set(p.boardColor);
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
        u.uQuaternary.value.set(p.quaternary);
        u.uQuinary.value.set(p.quinary);
      }
      gemRidgeMatRef.current?.color.set(p.primary);
      bezelRingMatRef.current?.color.set(p.isLight ? p.boardColor : "#080510");
      bezelEdgeMatRef.current?.color.set(p.primary);
      for (let i = 0; i < 4; i++) {
        const railMat = twinRailMatRefs.current[i];
        railMat?.color.set(p.secondary);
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
      if (bridgeRibsMatRef.current) {
        const u = bridgeRibsMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
      }
      if (meniscusMatRef.current) {
        const u = meniscusMatRef.current.uniforms;
        u.uIsLight.value = isLightVal;
        u.uPrimary.value.set(p.primary);
        u.uSecondary.value.set(p.secondary);
        u.uTertiary.value.set(p.tertiary);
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
          INTERPOSER_CONTOURS[i].tier === "A" ? p.tertiary : p.secondary;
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
    const delam = Math.max(0, Math.min(1, s * 1.65));

    // Flush Black-Opal 3D vault at scroll = 0, smoothly delaminating into crystal strata on scroll:
    const ySiliconBase = -s * 0.45 * 0.24;
    const yInterA = 0.045 + s * 0.95 * 0.72 + hoverLift * 0.45;
    const yInterB = 0.075 + s * 1.25 * 0.94 + hoverLift * 0.75;
    const yCloud = 0.105 + s * 1.45 * 1.12 + hoverLift * 0.95;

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
        coreCrystalRef.current.position.y = sceneSpecs.coreSaddleY + Math.sin(elapsed * 2.2) * 0.01;
      }
    }

    const dieTopWorldY = ySiliconBase + 0.16;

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
    const rmVal = reducedMotion ? 1 : 0;

    if (centralCoreMatRef.current) {
      centralCoreMatRef.current.uniforms.uTime.value = elapsed;
      centralCoreMatRef.current.uniforms.uHoverBoost.value = anim.hoverBoost;
      centralCoreMatRef.current.uniforms.uDiveFade.value = diveFade;
      centralCoreMatRef.current.uniforms.uReducedMotion.value = rmVal;
    }
    if (endocraniumMatRef.current) {
      endocraniumMatRef.current.uniforms.uTime.value = elapsed;
      endocraniumMatRef.current.uniforms.uHoverBoost.value = anim.hoverBoost;
      endocraniumMatRef.current.uniforms.uDiveFade.value = diveFade;
      endocraniumMatRef.current.uniforms.uReducedMotion.value = rmVal;
    }
    if (bridgeRibsMatRef.current) {
      bridgeRibsMatRef.current.uniforms.uTime.value = elapsed;
      bridgeRibsMatRef.current.uniforms.uHoverBoost.value = anim.hoverBoost;
      bridgeRibsMatRef.current.uniforms.uDiveFade.value = diveFade;
      bridgeRibsMatRef.current.uniforms.uReducedMotion.value = rmVal;
    }
    if (meniscusMatRef.current) {
      meniscusMatRef.current.uniforms.uTime.value = elapsed;
      meniscusMatRef.current.uniforms.uHoverBoost.value = anim.hoverBoost;
      meniscusMatRef.current.uniforms.uDelam.value = delam;
      meniscusMatRef.current.uniforms.uDiveFade.value = diveFade;
    }
    const coreFade = Math.max(0, 1 - diveFade * 1.15);
    if (gemRidgeMatRef.current) {
      gemRidgeMatRef.current.opacity = (0.32 + anim.hoverBoost * 0.22) * coreFade;
    }
    if (bezelRingMatRef.current) {
      bezelRingMatRef.current.opacity = 0.88 * coreFade;
    }
    if (bezelEdgeMatRef.current) {
      bezelEdgeMatRef.current.opacity = (0.48 + anim.hoverBoost * 0.25) * coreFade;
    }
    for (let i = 0; i < 4; i++) {
      const railMat = twinRailMatRefs.current[i];
      if (railMat) {
        railMat.opacity = 0.34 * coreFade;
      }
    }

    const interposerDelam = Math.min(1, delam + anim.hoverBoost * 0.12);
    if (interposerAGroupRef.current) {
      interposerAGroupRef.current.visible = s > 0.015;
    }
    if (interposerBGroupRef.current) {
      interposerBGroupRef.current.visible = s > 0.015;
    }
    for (let i = 0; i < INTERPOSER_CONTOURS.length; i++) {
      const interMat = interposerMatRefs.current[i];
      if (interMat) {
        interMat.uniforms.uTime.value = elapsed;
        interMat.uniforms.uHoverBoost.value = anim.hoverBoost;
        interMat.uniforms.uDelam.value = interposerDelam;
        interMat.uniforms.uDiveFade.value = diveFade;
        interMat.uniforms.uReducedMotion.value = rmVal;
      }
      const interEdge = interposerEdgeMatRefs.current[i];
      if (interEdge) {
        interEdge.opacity =
          delam *
          (INTERPOSER_CONTOURS[i].tier === "A" ? 0.36 : 0.30) *
          (1 - diveFade * 0.82);
      }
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
      u.uActiveDomain.value = activeDomain ? DOMAIN_INDEX_MAP[activeDomain] : -1;
      u.uDiveFade.value = diveFade;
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
        dieMat.uniforms.uReducedMotion.value = rmVal;
        dieMat.depthWrite = diveFade < 0.25;
      }
      const edgeMat = dieEdgeMatRefs.current[i];
      if (edgeMat) {
        edgeMat.opacity = (0.24 + currentHover * 0.52) * (1 - diveFade * 0.8);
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
                opacity={0.24}
                toneMapped={false}
              />
            </lineSegments>
          </group>
        ))}

        {/* Unifying Volume Element A: Recessed Sub-Cortical Endocranium & 12 Photonic Bridge Ribs */}
        <mesh geometry={sceneSpecs.endocraniumGeo} renderOrder={1}>
          <shaderMaterial
            ref={endocraniumMatRef}
            args={[sceneSpecs.endocraniumShaderParams]}
          />
        </mesh>
        <mesh geometry={sceneSpecs.bridgeRibsGeo} renderOrder={1}>
          <shaderMaterial
            ref={bridgeRibsMatRef}
            args={[sceneSpecs.bridgeRibsShaderParams]}
          />
        </mesh>

        {/* Black-Opal Silicon Faceted Gem + Bezel Aperture */}
        <group ref={coreCrystalRef} position={[0, sceneSpecs.coreSaddleY, -0.04]}>
          <mesh geometry={sceneSpecs.thalamusCrystalGeo} renderOrder={2}>
            <shaderMaterial
              ref={centralCoreMatRef}
              args={[sceneSpecs.centralCoreShaderParams]}
            />
          </mesh>
          <lineSegments geometry={sceneSpecs.gemRidgeGeo} renderOrder={2}>
            <lineBasicMaterial
              ref={gemRidgeMatRef}
              color={sceneSpecs.initialPrimaryHex}
              transparent
              opacity={0.32}
              toneMapped={false}
            />
          </lineSegments>
          <mesh geometry={sceneSpecs.coreApertureGeo} position={[0, -0.01, 0]} renderOrder={2}>
            <meshBasicMaterial
              ref={bezelRingMatRef}
              color={sceneSpecs.initialBoardHex}
              transparent
              opacity={0.88}
            />
          </mesh>
          <lineSegments geometry={sceneSpecs.bezelEdgeGeo} position={[0, -0.008, 0]} renderOrder={2}>
            <lineBasicMaterial
              ref={bezelEdgeMatRef}
              color={sceneSpecs.initialPrimaryHex}
              transparent
              opacity={0.48}
              toneMapped={false}
            />
          </lineSegments>
        </group>

        {/* Twin 3D Dome-Conforming Medial Fissure Optical Rails */}
        {([-MEDIAL_RAIL_X, MEDIAL_RAIL_X] as const).map((rx, railIdx) => (
          <group key={rx} position={[rx, 0, 0]}>
            <mesh geometry={sceneSpecs.anteriorRailGeo} renderOrder={2}>
              <meshBasicMaterial
                ref={(el) => {
                  twinRailMatRefs.current[railIdx * 2] = el;
                }}
                color={sceneSpecs.initialSecondaryHex}
                transparent
                opacity={0.34}
              />
            </mesh>
            <mesh geometry={sceneSpecs.posteriorRailGeo} renderOrder={2}>
              <meshBasicMaterial
                ref={(el) => {
                  twinRailMatRefs.current[railIdx * 2 + 1] = el;
                }}
                color={sceneSpecs.initialSecondaryHex}
                transparent
                opacity={0.34}
              />
            </mesh>
          </group>
        ))}

        {/* Unifying Volume Element B: Whisper-Thin Outer Black-Opal Fresnel Meniscus Shell */}
        <mesh geometry={sceneSpecs.meniscusShellGeo} renderOrder={10}>
          <shaderMaterial
            ref={meniscusMatRef}
            args={[sceneSpecs.meniscusShaderParams]}
          />
        </mesh>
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
        position={[0, 0.045, 0]}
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
                opacity={0}
                toneMapped={false}
              />
            </lineSegments>
          </group>
        ))}
      </group>

      {/* Plane 3B (1.25x): Split Left & Right Hemisphere Upper Glass Interposers */}
      <group
        ref={interposerBGroupRef}
        position={[0, 0.075, 0]}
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
                opacity={0}
                toneMapped={false}
              />
            </lineSegments>
          </group>
        ))}
      </group>

      {/* Plane 4 (1.45x): Split-Hemisphere Sparse Jewel-Toned Synaptic Glints */}
      <group ref={cloudGroupRef} position={[0, 0.105, 0]} name="plane-4-gyri-point-cloud">
        <mesh geometry={sceneSpecs.canopyGeo} renderOrder={7}>
          <shaderMaterial
            ref={canopyMatRef}
            args={[sceneSpecs.canopyShaderParams]}
          />
        </mesh>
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
