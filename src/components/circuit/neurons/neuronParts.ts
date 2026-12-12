// ── Shared High-Craft Semiconductor & Organic Curved Dendrite Builders ─────
// Named `three` imports only. Zero boxy EdgesGeometry wireframes.
// Every builder preserves `position`, `normal`, and `uv` buffers cleanly.

import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Matrix4,
  Quaternion,
  Shape,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";
import type { NeuronTextureFamily } from "@/data/types";
import { seededRandom } from "../brainContours";

export interface BuiltStopNeuronData {
  textureFamily: NeuronTextureFamily;
  somaCoreGeo: BufferGeometry;
  somaShellGeo: BufferGeometry;
  memoryCoreGeo: BufferGeometry;
  memoryShellGeo: BufferGeometry | null;
  dendriteBusGeo: BufferGeometry;
  dendriteRibbonGeo: BufferGeometry;
  smdMatrices: Matrix4[];
  bgaMatrices: Matrix4[];
  haloPointsGeo: BufferGeometry;
  subModuleCenters: readonly (readonly [number, number, number])[];
}

export function tagSubPart<T extends BufferGeometry>(geo: T, subPartId: number): T {
  const posAttr = geo.getAttribute("position");
  if (!posAttr) return geo;
  const count = posAttr.count;
  const arr = new Float32Array(count);
  arr.fill(subPartId);
  geo.setAttribute("aSubPartId", new Float32BufferAttribute(arr, 1));
  return geo;
}

// ── Merge Non-Indexed Geometries Preserving Position, Normal, UV & SubPartId ──

export function mergePartsWithUV(parts: BufferGeometry[]): BufferGeometry {
  const nonIndexed = parts.map((g) => {
    const out = g.index ? g.toNonIndexed() : g.clone();
    if (!out.getAttribute("normal")) {
      out.computeVertexNormals();
    }
    if (!out.getAttribute("uv")) {
      const count = out.getAttribute("position").count;
      out.setAttribute("uv", new Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    return out;
  });

  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.getAttribute("position").count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const subPartIds = new Float32Array(totalVerts);

  let offset = 0;
  for (const g of nonIndexed) {
    const posAttr = g.getAttribute("position");
    const normAttr = g.getAttribute("normal");
    const uvAttr = g.getAttribute("uv");
    const subAttr = g.getAttribute("aSubPartId");
    const count = posAttr.count;
    for (let i = 0; i < count; i++) {
      const dst3 = (offset + i) * 3;
      const dst2 = (offset + i) * 2;
      positions[dst3] = posAttr.getX(i);
      positions[dst3 + 1] = posAttr.getY(i);
      positions[dst3 + 2] = posAttr.getZ(i);
      normals[dst3] = normAttr.getX(i);
      normals[dst3 + 1] = normAttr.getY(i);
      normals[dst3 + 2] = normAttr.getZ(i);
      uvs[dst2] = uvAttr.getX(i);
      uvs[dst2 + 1] = uvAttr.getY(i);
      subPartIds[offset + i] = subAttr ? subAttr.getX(i) : -1.0;
    }
    offset += count;
    g.dispose();
  }

  for (const original of parts) {
    original.dispose();
  }

  const merged = new BufferGeometry();
  merged.setAttribute("position", new Float32BufferAttribute(positions, 3));
  merged.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  merged.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  merged.setAttribute("aSubPartId", new Float32BufferAttribute(subPartIds, 1));
  merged.computeBoundingSphere();
  return merged;
}

// ── Chamfered / Beveled Silicon Package & Substrate Builder ────────────────

export interface ChamferedPackageOptions {
  width: number;
  depth: number;
  height: number;
  cornerChamfer?: number;
  pin1Chamfer?: number;
  bevelSize?: number;
  bevelThickness?: number;
  sides?: number; // 4 = chamfered rect, >4 = regular polygon (e.g. 8 or 12)
  uvMode?: "planar-top" | "strata-side";
  tx?: number;
  ty?: number;
  tz?: number;
  ry?: number;
  rx?: number;
  rz?: number;
}

function buildRoundedRectShape(
  w: number,
  d: number,
  chamfer: number,
  pin1Extra: number
): Shape {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const c = Math.min(chamfer, hw * 0.4, hd * 0.4);
  const cPin = Math.min(c + pin1Extra, hw * 0.55, hd * 0.55);

  const shape = new Shape();
  shape.moveTo(-hw + cPin, -hd);
  shape.lineTo(hw - c, -hd);
  shape.lineTo(hw, -hd + c);
  shape.lineTo(hw, hd - c);
  shape.lineTo(hw - c, hd);
  shape.lineTo(-hw + c, hd);
  shape.lineTo(-hw, hd - c);
  shape.lineTo(-hw, -hd + cPin);
  shape.closePath();
  return shape;
}

function buildPolygonShape(radiusX: number, radiusZ: number, sides: number): Shape {
  const shape = new Shape();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    const x = Math.cos(a) * radiusX;
    const y = Math.sin(a) * radiusZ;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export function createChamferedPackage(opts: ChamferedPackageOptions): BufferGeometry {
  const {
    width,
    depth,
    height,
    cornerChamfer = Math.min(width, depth) * 0.08,
    pin1Chamfer = 0,
    bevelSize = 0.012,
    bevelThickness = 0.012,
    sides = 4,
    uvMode = "planar-top",
    tx = 0,
    ty = 0,
    tz = 0,
    ry = 0,
    rx = 0,
    rz = 0,
  } = opts;

  const shape =
    sides > 4
      ? buildPolygonShape(width * 0.5, depth * 0.5, sides)
      : buildRoundedRectShape(width, depth, cornerChamfer, pin1Chamfer);

  const extrudeDepth = Math.max(0.008, height - bevelThickness * 2);
  const raw = new ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelSize,
    bevelThickness,
    bevelSegments: 3,
    curveSegments: 8,
  });

  // Rotate from +Z extrusion to +Y vertical stack centered around Y = 0
  raw.rotateX(-Math.PI / 2);
  raw.translate(0, -extrudeDepth * 0.5, 0);

  const geo = raw.toNonIndexed();
  raw.dispose();

  const posAttr = geo.getAttribute("position");
  const count = posAttr.count;
  const uvs = new Float32Array(count * 2);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  const spanX = Math.max(1e-4, maxX - minX);
  const spanY = Math.max(1e-4, maxY - minY);
  const spanZ = Math.max(1e-4, maxZ - minZ);

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    if (uvMode === "strata-side") {
      uvs[i * 2] = (x - minX) / spanX;
      uvs[i * 2 + 1] = (y - minY) / spanY;
    } else {
      uvs[i * 2] = (x - minX) / spanX;
      uvs[i * 2 + 1] = (z - minZ) / spanZ;
    }
  }
  geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();

  if (rx !== 0) geo.rotateX(rx);
  if (ry !== 0) geo.rotateY(ry);
  if (rz !== 0) geo.rotateZ(rz);
  if (tx !== 0 || ty !== 0 || tz !== 0) geo.translate(tx, ty, tz);

  return geo;
}

// ── Precision Cylindrical Optics, Toruses & Skived Heatsink Fins ───────────

export function createCylindricalPart(
  rt: number,
  rb: number,
  h: number,
  segs = 20,
  tx = 0,
  ty = 0,
  tz = 0,
  rx = 0,
  rz = 0
): BufferGeometry {
  const g = new CylinderGeometry(rt, rb, h, segs, 1);
  if (rx !== 0) g.rotateX(rx);
  if (rz !== 0) g.rotateZ(rz);
  if (tx !== 0 || ty !== 0 || tz !== 0) g.translate(tx, ty, tz);
  return g;
}

export function createPrecisionTorus(
  radius: number,
  tube: number,
  tx = 0,
  ty = 0,
  tz = 0,
  rx = Math.PI / 2,
  ry = 0
): BufferGeometry {
  const g = new TorusGeometry(radius, tube, 12, 42);
  if (rx !== 0) g.rotateX(rx);
  if (ry !== 0) g.rotateY(ry);
  if (tx !== 0 || ty !== 0 || tz !== 0) g.translate(tx, ty, tz);
  return g;
}

export function createSkivedFinArray(opts: {
  width: number;
  height: number;
  depth: number;
  finCount: number;
  tx?: number;
  ty?: number;
  tz?: number;
  ry?: number;
}): BufferGeometry[] {
  const {
    width,
    height,
    depth,
    finCount,
    tx = 0,
    ty = 0,
    tz = 0,
    ry = 0,
  } = opts;
  const parts: BufferGeometry[] = [];
  const pitch = depth / Math.max(1, finCount - 1);
  const finThick = Math.min(0.012, pitch * 0.42);
  const cosR = Math.cos(ry);
  const sinR = Math.sin(ry);

  for (let i = 0; i < finCount; i++) {
    const localZ = -depth * 0.5 + i * pitch;
    const wx = tx + localZ * sinR;
    const wz = tz + localZ * cosR;
    parts.push(
      createChamferedPackage({
        width,
        depth: finThick,
        height,
        bevelSize: 0.003,
        bevelThickness: 0.003,
        cornerChamfer: 0.004,
        uvMode: "strata-side",
        tx: wx,
        ty,
        tz: wz,
        ry,
      })
    );
  }
  return parts;
}

// ── Tapered Curved 3D Tube (Optical Fibers, PCB Traces & Bond Wires) ───────

export function buildTaperedTube(
  curve: CatmullRomCurve3,
  tubularSegs: number,
  radialSegs: number,
  rStart: number,
  rEnd: number,
  uvStart = 0,
  uvEnd = 1,
  vStart = 0,
  vEnd = 1
): BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const P = new Vector3();
  const N = new Vector3();
  const B = new Vector3();
  const norm = new Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);

    // Smooth organic taper curve
    const r = rEnd + (rStart - rEnd) * Math.pow(1 - t, 0.72);
    const uVal = uvStart + t * (uvEnd - uvStart);

    for (let j = 0; j <= radialSegs; j++) {
      const vFrac = j / radialSegs;
      const theta = vFrac * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      norm.set(0, 0, 0).addScaledVector(N, cosT).addScaledVector(B, sinT).normalize();
      positions.push(P.x + norm.x * r, P.y + norm.y * r, P.z + norm.z * r);
      normals.push(norm.x, norm.y, norm.z);
      uvs.push(uVal, vStart + vFrac * (vEnd - vStart));
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + j + 1;
      const d = i * stride + j + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function setConstantUv(
  geo: BufferGeometry,
  uVal: number,
  vVal: number
): BufferGeometry {
  const count = geo.getAttribute("position").count;
  const uvs = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    uvs[i * 2] = uVal;
    uvs[i * 2 + 1] = vVal;
  }
  geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  return geo;
}

export function remapUvBand(
  geo: BufferGeometry,
  vMin: number,
  vMax: number,
  swapToRadialX = false
): BufferGeometry {
  const uvAttr = geo.getAttribute("uv");
  if (!uvAttr) return geo;
  for (let i = 0; i < uvAttr.count; i++) {
    const origU = uvAttr.getX(i);
    const origV = uvAttr.getY(i);
    const nextU = swapToRadialX ? origV : origU;
    const nextV = vMin + (swapToRadialX ? origU : origV) * (vMax - vMin);
    uvAttr.setXY(i, nextU, nextV);
  }
  uvAttr.needsUpdate = true;
  return geo;
}

// ── Cardinal / Sector Edge Bus Manifolds (45° Copper -> CPO -> Laminar Glass) ─

export interface EdgeBusBankSpec {
  /** Outward azimuth angle in XZ plane (0 = +Z South, PI/2 = +X East, PI = -Z North, -PI/2 = -X West). */
  angle: number;
  /** Distance from chip center to trace start on substrate. */
  traceStartR: number;
  /** Distance from chip center where the CPO coupler inner wall butts flush against outer crystal shell. */
  couplerEdgeR: number;
  /** Distance from chip center where the laminar crystal ribbon docks onto the perimeter landing manifold. */
  landingR: number;
  /** Number of parallel equidistant lanes per bank (default 4). */
  lanes?: number;
  /** Optional sub-module index for 1-to-1 hardware/UI bidirectional highlighting. */
  subPartId?: number;
}

export interface EdgeBusManifoldOptions {
  banks: EdgeBusBankSpec[];
  baseY?: number;
  dropY?: number;
  tracePitch?: number;
  ribbonPitch?: number;
  includeLandingRing?: boolean;
  landingRingSides?: number;
  landingWidth?: number;
  landingDepth?: number;
}

const UP_AXIS = new Vector3(0, 1, 0);
const TMP_ORIENT_QUAT = new Quaternion();

function buildChamferedLandingRing(opts: {
  width: number;
  depth: number;
  rimWidth: number;
  height: number;
  y: number;
  sides: number;
}): BufferGeometry {
  const { width, depth, rimWidth, height, y, sides } = opts;
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const innerW = Math.max(0.1, width - rimWidth * 2);
  const innerD = Math.max(0.1, depth - rimWidth * 2);

  const outer =
    sides > 4
      ? buildPolygonShape(hw, hd, sides)
      : buildRoundedRectShape(width, depth, Math.min(width, depth) * 0.1, 0);

  // Inner hole must wind clockwise (opposite outer CCW)
  const hole = new Shape();
  if (sides > 4) {
    const ihw = innerW * 0.5;
    const ihd = innerD * 0.5;
    for (let i = sides - 1; i >= 0; i--) {
      const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
      const px = Math.cos(a) * ihw;
      const py = Math.sin(a) * ihd;
      if (i === sides - 1) hole.moveTo(px, py);
      else hole.lineTo(px, py);
    }
    hole.closePath();
  } else {
    const ihw = innerW * 0.5;
    const ihd = innerD * 0.5;
    const c = Math.min(Math.min(innerW, innerD) * 0.09, ihw * 0.4, ihd * 0.4);
    hole.moveTo(-ihw + c, -ihd);
    hole.lineTo(-ihw, -ihd + c);
    hole.lineTo(-ihw, ihd - c);
    hole.lineTo(-ihw + c, ihd);
    hole.lineTo(ihw - c, ihd);
    hole.lineTo(ihw, ihd - c);
    hole.lineTo(ihw, -ihd + c);
    hole.lineTo(ihw - c, -ihd);
    hole.closePath();
  }
  outer.holes.push(hole);

  const extrudeDepth = Math.max(0.006, height - 0.004);
  const raw = new ExtrudeGeometry(outer, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelSize: 0.0025,
    bevelThickness: 0.002,
    bevelSegments: 2,
    curveSegments: 4,
  });
  raw.rotateX(-Math.PI / 2);
  raw.translate(0, y - extrudeDepth * 0.5, 0);

  const geo = raw.toNonIndexed();
  raw.dispose();
  geo.computeVertexNormals();
  return setConstantUv(geo, 0.5, 0.41);
}

export function createEdgeBusManifold(opts: EdgeBusManifoldOptions): {
  busGeo: BufferGeometry;
  ribbonGeo: BufferGeometry;
} {
  const {
    banks,
    baseY = -0.028,
    dropY = 0.085,
    tracePitch = 0.018,
    ribbonPitch = 0.016,
    includeLandingRing = true,
    landingRingSides = 8,
    landingWidth,
    landingDepth,
  } = opts;

  const busParts: BufferGeometry[] = [];
  const ribbonParts: BufferGeometry[] = [];
  const couplerDepth = 0.044;
  const landingY = baseY - dropY;

  let maxLandingR = 0;

  for (let b = 0; b < banks.length; b++) {
    const bank = banks[b];
    const theta = bank.angle;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const radial = new Vector3(sinT, 0, cosT);
    const tangent = new Vector3(cosT, 0, -sinT);

    const lanes = bank.lanes ?? 4;
    const laneMid = (lanes - 1) * 0.5;
    const subId = bank.subPartId ?? -1;
    const maybeTag = <T extends BufferGeometry>(g: T): T =>
      subId >= 0 ? tagSubPart(g, subId) : g;
    const couplerCenterR = bank.couplerEdgeR + couplerDepth * 0.5;
    const couplerExitR = bank.couplerEdgeR + couplerDepth;
    const couplerInR = bank.couplerEdgeR - 0.003;
    const traceSpan = Math.max(0.06, couplerInR - bank.traceStartR);
    const fiberSpan = Math.max(0.14, bank.landingR - couplerExitR);
    const traceY = baseY + 0.003;

    if (bank.landingR > maxLandingR) {
      maxLandingR = bank.landingR;
    }

    // 1. Equidistant 45°-filleted octilinear copper trace highway (`vUv.y ∈ [0.08, 0.22]`)
    for (let l = 0; l < lanes; l++) {
      const rel = l - laneMid;
      const innerLat = rel * (tracePitch * 0.72);
      const outerLat = rel * tracePitch;
      const deltaLat = outerLat - innerLat;
      const chamferLen = Math.abs(deltaLat);

      const pStart = radial
        .clone()
        .multiplyScalar(bank.traceStartR)
        .addScaledVector(tangent, innerLat)
        .setY(traceY);
      const pEnd = radial
        .clone()
        .multiplyScalar(couplerInR)
        .addScaledVector(tangent, outerLat)
        .setY(traceY);

      let traceCurve: CatmullRomCurve3;
      if (chamferLen > 0.002 && traceSpan > chamferLen + 0.024) {
        const bend1R = bank.traceStartR + (traceSpan - chamferLen) * 0.45;
        const bend2R = bend1R + chamferLen;
        const p1 = radial
          .clone()
          .multiplyScalar(bend1R)
          .addScaledVector(tangent, innerLat)
          .setY(traceY);
        const p2 = radial
          .clone()
          .multiplyScalar(bend2R)
          .addScaledVector(tangent, outerLat)
          .setY(traceY);
        traceCurve = new CatmullRomCurve3(
          [pStart, p1, p2, pEnd],
          false,
          "catmullrom",
          0.06
        );
      } else {
        const pMid = pStart.clone().lerp(pEnd, 0.5);
        traceCurve = new CatmullRomCurve3(
          [pStart, pMid, pEnd],
          false,
          "catmullrom",
          0.06
        );
      }

      busParts.push(
        maybeTag(
          buildTaperedTube(traceCurve, 12, 6, 0.0036, 0.0034, 0.0, 1.0, 0.08, 0.22)
        )
      );

      const startPad = new CylinderGeometry(0.0068, 0.0076, 0.0035, 10);
      startPad.translate(pStart.x, traceY, pStart.z);
      busParts.push(maybeTag(setConstantUv(startPad, 0.12, 0.14)));

      const couplerPad = new CylinderGeometry(0.0062, 0.0070, 0.0035, 10);
      couplerPad.translate(pEnd.x, traceY, pEnd.z);
      busParts.push(maybeTag(setConstantUv(couplerPad, 0.88, 0.14)));
    }

    // 2. Flush Edge-Mounted CPO Optical Coupler Block (`vUv.y ∈ [0.35, 0.46]`)
    const couplerWidth = Math.max(0.085, (lanes - 1) * Math.max(tracePitch, ribbonPitch) + 0.036);
    const coupler = createChamferedPackage({
      width: couplerWidth,
      depth: couplerDepth,
      height: 0.024,
      cornerChamfer: 0.007,
      bevelSize: 0.003,
      bevelThickness: 0.003,
      ry: theta,
      tx: sinT * couplerCenterR,
      ty: baseY + 0.01,
      tz: cosT * couplerCenterR,
    });
    busParts.push(maybeTag(remapUvBand(coupler, 0.35, 0.46, true)));

    // Perimeter landing dock ferrule block at `bank.landingR`
    const dockBlock = createChamferedPackage({
      width: couplerWidth * 0.94,
      depth: 0.03,
      height: 0.018,
      cornerChamfer: 0.005,
      bevelSize: 0.0025,
      bevelThickness: 0.0025,
      ry: theta,
      tx: sinT * bank.landingR,
      ty: landingY + 0.007,
      tz: cosT * bank.landingR,
    });
    busParts.push(maybeTag(remapUvBand(dockBlock, 0.35, 0.46, true)));

    // 3. Laminar Parallel Equidistant Crystal Ribbon Waveguides (`vUv.y ∈ [0.58, 0.96]`)
    for (let l = 0; l < lanes; l++) {
      const rel = l - laneMid;
      const lat = rel * ribbonPitch;

      const p0 = radial
        .clone()
        .multiplyScalar(couplerExitR)
        .addScaledVector(tangent, lat)
        .setY(baseY + 0.01);
      const p1 = p0.clone().addScaledVector(radial, fiberSpan * 0.28);
      const p2 = radial
        .clone()
        .multiplyScalar(couplerExitR + fiberSpan * 0.68)
        .addScaledVector(tangent, lat)
        .setY(baseY + 0.01 - dropY * 0.58);
      const p3 = radial
        .clone()
        .multiplyScalar(bank.landingR)
        .addScaledVector(tangent, lat)
        .setY(landingY + 0.008);

      const fiberCurve = new CatmullRomCurve3(
        [p0, p1, p2, p3],
        false,
        "centripetal",
        0.5
      );

      // Thin inner photonic core filament -> Bucket 0 opaque-bus
      busParts.push(
        maybeTag(
          buildTaperedTube(fiberCurve, 20, 6, 0.0021, 0.0015, 0.0, 1.0, 0.58, 0.96)
        )
      );

      // Outer crystal glass cladding -> Bucket 3 crystal-ribbon
      ribbonParts.push(
        maybeTag(
          buildTaperedTube(fiberCurve, 20, 8, 0.0054, 0.0034, 0.0, 1.0, 0.58, 0.96)
        )
      );

      // Precision mid-span metallic resonator collar (`t = 0.5`)
      const midPos = fiberCurve.getPointAt(0.5);
      const midTan = fiberCurve.getTangentAt(0.5).normalize();
      TMP_ORIENT_QUAT.setFromUnitVectors(UP_AXIS, midTan);
      const midCollar = new CylinderGeometry(0.0056, 0.0056, 0.012, 10);
      midCollar.applyQuaternion(TMP_ORIENT_QUAT);
      midCollar.translate(midPos.x, midPos.y, midPos.z);
      busParts.push(maybeTag(setConstantUv(midCollar, 0.5, 0.41)));
    }
  }

  if (includeLandingRing && maxLandingR > 0.2) {
    const ringSpanW = landingWidth ?? maxLandingR * 2.04;
    const ringSpanD = landingDepth ?? maxLandingR * 2.04;
    busParts.push(
      buildChamferedLandingRing({
        width: ringSpanW,
        depth: ringSpanD,
        rimWidth: 0.044,
        height: 0.014,
        y: landingY,
        sides: landingRingSides,
      })
    );
  }

  return {
    busGeo: mergePartsWithUV(busParts),
    ribbonGeo: mergePartsWithUV(ribbonParts),
  };
}

// ── Coplanar EMIB / CoWoS-L Silicon Bridges & Ventral Axon Dock Collar ─────

export interface CoplanarBridgeSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
  y?: number;
  ry?: number;
  height?: number;
  subPartId?: number;
}

export function createCoplanarSiliconBridges(
  specs: CoplanarBridgeSpec[]
): BufferGeometry[] {
  return specs.map(({ x, z, width, depth, y = 0.016, ry = 0, height = 0.012, subPartId }) => {
    const strip = createChamferedPackage({
      width,
      depth,
      height,
      cornerChamfer: Math.min(width, depth) * 0.14,
      bevelSize: 0.0025,
      bevelThickness: 0.0025,
      tx: x,
      ty: y,
      tz: z,
      ry,
    });
    const uvMapped = remapUvBand(strip, 0.08, 0.22, false);
    return subPartId !== undefined ? tagSubPart(uvMapped, subPartId) : uvMapped;
  });
}

export function createVentralDockCollar(opts?: {
  substrateBottomY?: number;
  dockY?: number;
  expressOffsetX?: number;
  tz?: number;
}): BufferGeometry {
  const {
    substrateBottomY = -0.068,
    dockY = -0.14,
    expressOffsetX = 0.12,
    tz = 0,
  } = opts ?? {};

  const spanH = Math.max(0.036, substrateBottomY - dockY);
  const midY = (substrateBottomY + dockY) * 0.5 + 0.008;

  const manifold = createChamferedPackage({
    width: expressOffsetX * 2 + 0.11,
    depth: 0.11,
    height: spanH * 0.72,
    cornerChamfer: 0.022,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    tx: 0,
    ty: midY,
    tz,
  });

  const ports: BufferGeometry[] = [remapUvBand(manifold, 0.35, 0.46, true)];
  for (const px of [-expressOffsetX, 0, expressOffsetX] as const) {
    const r = px === 0 ? 0.024 : 0.017;
    const barrel = createCylindricalPart(
      r * 1.15,
      r * 0.9,
      spanH * 0.85,
      14,
      px,
      dockY + spanH * 0.42,
      tz
    );
    ports.push(setConstantUv(barrel, 0.5, 0.41));
  }
  return mergePartsWithUV(ports);
}

// ── Sleek Comet-Tailed Photon Soliton Geometry (uv.y = 0 tail -> 1 nose) ───

export function createPhotonSolitonGeometry(): BufferGeometry {
  // Profile along Y: tail tip (-0.052) -> peak forward shoulder (+0.018) -> nose (+0.038)
  const profile: Vector2[] = [
    new Vector2(0.0, -0.052),
    new Vector2(0.0026, -0.036),
    new Vector2(0.0058, -0.014),
    new Vector2(0.0092, 0.006),
    new Vector2(0.0104, 0.019),
    new Vector2(0.0086, 0.029),
    new Vector2(0.0044, 0.035),
    new Vector2(0.0, 0.038),
  ];

  const lathe = new LatheGeometry(profile, 12);
  lathe.computeVertexNormals();

  const posAttr = lathe.getAttribute("position");
  const uvAttr = lathe.getAttribute("uv");
  const minY = -0.052;
  const spanY = 0.09;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    const vAlong = Math.max(0, Math.min(1, (y - minY) / spanY));
    uvAttr.setY(i, vAlong);
  }
  uvAttr.needsUpdate = true;

  const nonIndexed = lathe.toNonIndexed();
  lathe.dispose();
  nonIndexed.computeBoundingSphere();
  return nonIndexed;
}

// (Arched parabolic wire staples removed — replaced by createCoplanarSiliconBridges)

// ── Instanced Micro-Hardware Rings (SMD MLCC Capacitors & Gold BGA Balls) ──

export function createSmdCapacitorRing(
  halfW: number,
  halfD: number,
  y: number,
  countX: number,
  countZ: number,
  rows = 2
): Matrix4[] {
  const mats: Matrix4[] = [];
  for (let row = 0; row < rows; row++) {
    const pad = row * 0.036;
    const wx = halfW + pad;
    const wz = halfD + pad;

    for (let i = 0; i < countX; i++) {
      const t = countX === 1 ? 0 : (i / (countX - 1)) * 2 - 1;
      const x = t * (wx - 0.04);
      mats.push(new Matrix4().makeTranslation(x, y, -wz));
      mats.push(new Matrix4().makeTranslation(x, y, wz));
    }
    for (let i = 0; i < countZ; i++) {
      const t = countZ === 1 ? 0 : (i / (countZ - 1)) * 2 - 1;
      const z = t * (wz - 0.04);
      mats.push(
        new Matrix4().makeRotationY(Math.PI / 2).setPosition(-wx, y, z)
      );
      mats.push(
        new Matrix4().makeRotationY(Math.PI / 2).setPosition(wx, y, z)
      );
    }
  }
  return mats;
}

export function createBgaBallPerimeter(
  halfW: number,
  halfD: number,
  y: number,
  countX: number,
  countZ: number
): Matrix4[] {
  const mats: Matrix4[] = [];
  for (let ix = 0; ix < countX; ix++) {
    const x = -halfW + (ix / Math.max(1, countX - 1)) * halfW * 2;
    for (let iz = 0; iz < countZ; iz++) {
      const isEdge =
        ix <= 1 || ix >= countX - 2 || iz <= 1 || iz >= countZ - 2;
      if (!isEdge) continue;
      const z = -halfD + (iz / Math.max(1, countZ - 1)) * halfD * 2;
      mats.push(new Matrix4().makeTranslation(x, y, z));
    }
  }
  return mats;
}

// ── Local Floating Synaptic Particle Halo ──────────────────────────────────

export function createLocalSynapticHalo(
  count = 110,
  rMin = 0.48,
  rMax = 1.25,
  seed = 11
): BufferGeometry {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const angle = seededRandom(i * 19.3 + seed) * Math.PI * 2;
    const rad = rMin + seededRandom(i * 37.7 + seed) * (rMax - rMin);
    const y = (seededRandom(i * 59.1 + seed) - 0.45) * 0.42;
    positions[i * 3] = Math.cos(angle) * rad;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * rad;
    phases[i] = seededRandom(i * 83.9 + seed);
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("aPhase", new Float32BufferAttribute(phases, 1));
  return geo;
}
