// ── Shared High-Craft Semiconductor & Organic Curved Dendrite Builders ─────
// Named `three` imports only. Zero boxy EdgesGeometry wireframes.
// Every builder preserves `position`, `normal`, and `uv` buffers cleanly.

import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Matrix4,
  Shape,
  SphereGeometry,
  TorusGeometry,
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

// ── Tapered Curved 3D Tube (Organic Dendrites, Ribbon Jumpers & Fiber Trunks) ─

export function buildTaperedTube(
  curve: CatmullRomCurve3,
  tubularSegs: number,
  radialSegs: number,
  rStart: number,
  rEnd: number,
  uvStart = 0,
  uvEnd = 1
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
      uvs.push(uVal, vFrac);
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

// ── Multi-Generational Organic Curved Dendritic Arbor + Synaptic Boutons ───

export interface OrganicDendriteOptions {
  roots: number;
  innerR: number;
  outerR: number;
  baseY?: number;
  seedOffset?: number;
  trunkRadius?: number;
  spreadY?: number;
}

export function createOrganicDendriteArbor(
  opts: OrganicDendriteOptions
): BufferGeometry {
  const {
    roots,
    innerR,
    outerR,
    baseY = -0.02,
    seedOffset = 1,
    trunkRadius = 0.024,
    spreadY = 0.14,
  } = opts;

  const parts: BufferGeometry[] = [];
  const span = outerR - innerR;

  for (let i = 0; i < roots; i++) {
    const baseAngle = (i / roots) * Math.PI * 2 + (seededRandom(i * 17.3 + seedOffset) - 0.5) * 0.22;
    const sweepSign = i % 2 === 0 ? 1 : -1;
    const p0 = new Vector3(
      Math.sin(baseAngle) * innerR,
      baseY,
      Math.cos(baseAngle) * innerR
    );
    const a1 = baseAngle + sweepSign * 0.14;
    const p1 = new Vector3(
      Math.sin(a1) * (innerR + span * 0.36),
      baseY + (seededRandom(i * 31.1 + seedOffset) - 0.35) * spreadY * 0.6,
      Math.cos(a1) * (innerR + span * 0.36)
    );
    const a2 = baseAngle - sweepSign * 0.08;
    const p2 = new Vector3(
      Math.sin(a2) * (innerR + span * 0.72),
      baseY + (seededRandom(i * 47.9 + seedOffset) - 0.4) * spreadY,
      Math.cos(a2) * (innerR + span * 0.72)
    );

    const trunkCurve = new CatmullRomCurve3([p0, p1, p2], false, "centripetal", 0.5);
    parts.push(buildTaperedTube(trunkCurve, 12, 7, trunkRadius, trunkRadius * 0.42, 0.0, 0.55));

    // Fork into 2 sweeping secondary & tertiary branches with synaptic terminal boutons
    for (const side of [-1, 1] as const) {
      const branchBaseAngle = a2 + side * (0.34 + seededRandom(i * 19 + side * 7 + seedOffset) * 0.16);
      const b1 = new Vector3(
        p2.x + Math.sin(branchBaseAngle) * span * 0.24,
        p2.y + (seededRandom(i * 61 + side * 13 + seedOffset) - 0.45) * spreadY * 0.8,
        p2.z + Math.cos(branchBaseAngle) * span * 0.24
      );
      const tipAngle = branchBaseAngle + side * 0.22;
      const b2 = new Vector3(
        b1.x + Math.sin(tipAngle) * span * 0.28,
        b1.y + (seededRandom(i * 73 + side * 29 + seedOffset) - 0.45) * spreadY * 0.9,
        b1.z + Math.cos(tipAngle) * span * 0.28
      );

      const branchCurve = new CatmullRomCurve3([p2.clone(), b1, b2], false, "centripetal", 0.5);
      parts.push(
        buildTaperedTube(
          branchCurve,
          10,
          6,
          trunkRadius * 0.42,
          trunkRadius * 0.18,
          0.55,
          1.0
        )
      );

      // Smooth synaptic bouton bulb at dendritic tip (`uv.x = 1.0` glows warmly)
      const bouton = new SphereGeometry(trunkRadius * 0.58, 10, 8);
      bouton.scale(1.15, 0.82, 1.15);
      bouton.translate(b2.x, b2.y, b2.z);
      const bCount = bouton.getAttribute("position").count;
      const bUvs = new Float32Array(bCount * 2);
      for (let k = 0; k < bCount; k++) {
        bUvs[k * 2] = 0.98;
        bUvs[k * 2 + 1] = 0.5;
      }
      bouton.setAttribute("uv", new Float32BufferAttribute(bUvs, 2));
      parts.push(bouton);

      // Delicate tertiary twig off the middle of the branch
      const twigMid = branchCurve.getPointAt(0.48);
      const twigAngle = branchBaseAngle - side * 0.48;
      const twigTip = new Vector3(
        twigMid.x + Math.sin(twigAngle) * span * 0.2,
        twigMid.y + (seededRandom(i * 97 + side * 5 + seedOffset) - 0.5) * spreadY * 0.7,
        twigMid.z + Math.cos(twigAngle) * span * 0.2
      );
      const twigCurve = new CatmullRomCurve3(
        [
          twigMid,
          twigMid.clone().lerp(twigTip, 0.5).add(new Vector3(0, 0.025 * side, 0)),
          twigTip,
        ],
        false,
        "centripetal",
        0.5
      );
      parts.push(
        buildTaperedTube(twigCurve, 7, 5, trunkRadius * 0.26, trunkRadius * 0.12, 0.72, 1.0)
      );

      const twigBouton = new SphereGeometry(trunkRadius * 0.42, 8, 6);
      twigBouton.translate(twigTip.x, twigTip.y, twigTip.z);
      const tbCount = twigBouton.getAttribute("position").count;
      const tbUvs = new Float32Array(tbCount * 2);
      for (let k = 0; k < tbCount; k++) {
        tbUvs[k * 2] = 1.0;
        tbUvs[k * 2 + 1] = 0.5;
      }
      twigBouton.setAttribute("uv", new Float32BufferAttribute(tbUvs, 2));
      parts.push(twigBouton);
    }
  }

  return mergePartsWithUV(parts);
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
