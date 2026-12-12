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
  somaGeo: BufferGeometry;
  memoryGeo: BufferGeometry;
  dendriteGeo: BufferGeometry;
  smdMatrices: Matrix4[];
  bgaMatrices: Matrix4[];
  haloPointsGeo: BufferGeometry;
}

// ── Merge Non-Indexed Geometries Preserving Position, Normal & UV ──────────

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

  let offset = 0;
  for (const g of nonIndexed) {
    const posAttr = g.getAttribute("position");
    const normAttr = g.getAttribute("normal");
    const uvAttr = g.getAttribute("uv");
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

function setConstantUv(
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

function remapUvBand(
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

// ── Hybrid 45° PCB Differential Traces + Optical Couplers + Glass Ribbons ──

export interface HybridInterconnectOptions {
  ports: number;
  innerR: number;
  outerR: number;
  baseY?: number;
  seedOffset?: number;
  strandsPerPort?: 2 | 3;
  spreadY?: number;
  rotationOffset?: number;
}

const UP_AXIS = new Vector3(0, 1, 0);
const TMP_ORIENT_QUAT = new Quaternion();

export function createHybridSiliconInterconnect(
  opts: HybridInterconnectOptions
): BufferGeometry {
  const {
    ports,
    innerR,
    outerR,
    baseY = -0.026,
    seedOffset = 1,
    strandsPerPort = 2,
    spreadY = 0.11,
    rotationOffset = 0,
  } = opts;

  const parts: BufferGeometry[] = [];
  const totalSpan = Math.max(0.24, outerR - innerR);
  const innerOriginR = innerR * 0.84;
  const couplerR = innerR + totalSpan * 0.22;
  const couplerExitR = couplerR + 0.024;
  const fiberSpan = Math.max(0.16, outerR - couplerExitR);

  for (let p = 0; p < ports; p++) {
    const theta = rotationOffset + (p / ports) * Math.PI * 2;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const radial = new Vector3(sinT, 0, cosT);
    const tangent = new Vector3(cosT, 0, -sinT);
    const doglegSign = p % 2 === 0 ? 1 : -1;

    // 1. Differential 45°-chamfered metallic PCB traces + annular via pads (`vUv.y ∈ [0.08, 0.24]`)
    for (const lane of [-0.015, 0.015] as const) {
      const traceY = baseY + 0.004;
      const traceStart = radial
        .clone()
        .multiplyScalar(innerOriginR)
        .addScaledVector(tangent, lane)
        .setY(traceY);
      const doglegStartR = innerOriginR + (couplerR - innerOriginR) * 0.36;
      const doglegShift = doglegSign * 0.022;
      const doglegEndR = doglegStartR + Math.abs(doglegShift);

      const t1 = radial
        .clone()
        .multiplyScalar(doglegStartR)
        .addScaledVector(tangent, lane)
        .setY(traceY);
      const t2 = radial
        .clone()
        .multiplyScalar(doglegEndR)
        .addScaledVector(tangent, lane + doglegShift)
        .setY(traceY);
      const t3 = radial
        .clone()
        .multiplyScalar(couplerR - 0.016)
        .addScaledVector(tangent, lane * 0.72 + doglegShift * 0.35)
        .setY(traceY);

      const traceCurve = new CatmullRomCurve3(
        [traceStart, t1, t2, t3],
        false,
        "catmullrom",
        0.08
      );
      parts.push(
        buildTaperedTube(traceCurve, 12, 6, 0.0038, 0.0036, 0.0, 1.0, 0.08, 0.22)
      );

      const innerVia = new CylinderGeometry(0.0095, 0.011, 0.005, 12);
      innerVia.translate(traceStart.x, traceY, traceStart.z);
      parts.push(setConstantUv(innerVia, 0.15, 0.14));

      const couplerVia = new CylinderGeometry(0.0085, 0.0095, 0.005, 12);
      couplerVia.translate(t3.x, traceY, t3.z);
      parts.push(setConstantUv(couplerVia, 0.85, 0.14));
    }

    // Delicate arched gold bond-wire jumper bridging substrate die edge to optical coupler
    const bondStart = radial
      .clone()
      .multiplyScalar(innerOriginR * 0.94)
      .setY(baseY + 0.012);
    const bondEnd = radial
      .clone()
      .multiplyScalar(couplerR - 0.01)
      .setY(baseY + 0.014);
    const bondMid = bondStart
      .clone()
      .lerp(bondEnd, 0.5)
      .add(new Vector3(0, 0.026, 0));
    const bondCurve = new CatmullRomCurve3(
      [bondStart, bondMid, bondEnd],
      false,
      "centripetal",
      0.5
    );
    parts.push(
      buildTaperedTube(bondCurve, 10, 6, 0.0026, 0.0026, 0.1, 0.9, 0.1, 0.22)
    );

    // 2. Edge-mounted Micro-Ferrule Optical Coupler Housing (`vUv.y ∈ [0.34, 0.48]`)
    const coupler = createChamferedPackage({
      width: 0.064,
      depth: 0.044,
      height: 0.024,
      cornerChamfer: 0.007,
      bevelSize: 0.0035,
      bevelThickness: 0.0035,
      ry: theta,
      tx: sinT * couplerR,
      ty: baseY + 0.009,
      tz: cosT * couplerR,
    });
    parts.push(remapUvBand(coupler, 0.35, 0.46, true));

    // 3. C1-Tangent-Continuous Multi-Strand Glass Optical Ribbons (`vUv.y ∈ [0.58, 0.96]`)
    const sweepRand = seededRandom(p * 19.7 + seedOffset) - 0.5;
    const portDrop = -0.02 - seededRandom(p * 37.3 + seedOffset) * spreadY;
    const strandMid = (strandsPerPort - 1) * 0.5;

    for (let s = 0; s < strandsPerPort; s++) {
      const rel = s - strandMid;
      const startLat = rel * 0.014;
      const fanLat = rel * 0.056 + sweepRand * 0.055;
      const strandYOffset = (s % 2 === 0 ? 1 : -1) * 0.004;

      // p0 -> p1 strictly collinear along outward normal `radial` for seamless C1 coupler exit
      const p0 = radial
        .clone()
        .multiplyScalar(couplerExitR)
        .addScaledVector(tangent, startLat)
        .setY(baseY + 0.01);
      const p1 = p0.clone().addScaledVector(radial, fiberSpan * 0.25);
      const p2 = radial
        .clone()
        .multiplyScalar(couplerExitR + fiberSpan * 0.64)
        .addScaledVector(tangent, startLat + fanLat * 0.55)
        .setY(baseY + 0.008 + portDrop * 0.52 + strandYOffset);
      const p3 = radial
        .clone()
        .multiplyScalar(outerR)
        .addScaledVector(tangent, startLat + fanLat * 1.15)
        .setY(baseY + portDrop + strandYOffset * 1.4);

      const fiberCurve = new CatmullRomCurve3(
        [p0, p1, p2, p3],
        false,
        "centripetal",
        0.5
      );
      parts.push(
        buildTaperedTube(fiberCurve, 24, 10, 0.0058, 0.0029, 0.0, 1.0, 0.58, 0.96)
      );

      // Mid-span metallic resonator collar (`t = 0.5`)
      const midPos = fiberCurve.getPointAt(0.5);
      const midTan = fiberCurve.getTangentAt(0.5).normalize();
      TMP_ORIENT_QUAT.setFromUnitVectors(UP_AXIS, midTan);
      const midCollar = new CylinderGeometry(0.0052, 0.0052, 0.014, 10);
      midCollar.applyQuaternion(TMP_ORIENT_QUAT);
      midCollar.translate(midPos.x, midPos.y, midPos.z);
      parts.push(setConstantUv(midCollar, 0.5, 0.41));

      // Sleek tapered optical prism sleeve at fiber tip (`t = 1.0`) — zero spherical bulbs
      const tipTan = fiberCurve.getTangentAt(1.0).normalize();
      TMP_ORIENT_QUAT.setFromUnitVectors(UP_AXIS, tipTan);
      const tipSleeve = new CylinderGeometry(0.0018, 0.0046, 0.022, 10);
      tipSleeve.applyQuaternion(TMP_ORIENT_QUAT);
      tipSleeve.translate(p3.x, p3.y, p3.z);
      parts.push(setConstantUv(tipSleeve, 0.99, 0.98));
    }
  }

  return mergePartsWithUV(parts);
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

// ── Arched Parabolic Fiber Ribbon Jumpers & Gold Bond-Wire Arcs ────────────

export function createArchedJumpers(
  arcs: Array<{ from: [number, number, number]; to: [number, number, number]; archH: number; radius?: number }>
): BufferGeometry[] {
  return arcs.map(({ from, to, archH, radius = 0.008 }) => {
    const p0 = new Vector3(...from);
    const p2 = new Vector3(...to);
    const mid = p0.clone().lerp(p2, 0.5);
    mid.y += archH;
    const curve = new CatmullRomCurve3([p0, mid, p2], false, "centripetal", 0.5);
    return buildTaperedTube(curve, 12, 6, radius, radius, 0.1, 0.9);
  });
}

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
