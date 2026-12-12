// ── Lightweight 9-Stop Flight Spline, Multi-Core Optical Conduits & Step-Rings ─
// Loaded immediately by ChipScene & SiliconNeuronNetwork.
// Zero heavy stop-specific 3D meshes are included here; those stream lazily
// via dynamic `import("./stop01About")` .. `import("./stop08Contact")`.

import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  TubeGeometry,
  Vector3,
} from "three";
import { BRAIN_REGIONS } from "@/data/profile";
import type {
  HardwareVoiceTier,
  SectionFramingMode,
  SymphonyPreset,
} from "@/data/types";
import { seededRandom } from "../brainContours";
import { ACCENT_INDEX_MAP } from "../types";
import { buildTaperedTube, mergePartsWithUV } from "./neuronParts";

export const MAX_STEP_RINGS = 256;
export const MAX_PACKET_SLOTS = 256;

export interface FlightCurvesSpec {
  flightCamCurve: CatmullRomCurve3;
  flightTargetCurve: CatmullRomCurve3;
}

export interface CollateralAxonSpec {
  id: string;
  tubeGeo: BufferGeometry;
  innerCoreGeo: BufferGeometry;
  curve: CatmullRomCurve3;
  regionIndex: number;
  accentIndex: number;
  voiceTier: "collateralA" | "collateralB";
}

export interface MusicalPacketSlot {
  curve: CatmullRomCurve3;
  uStart: number;
  uEnd: number;
  stepIndex: number;
  stepsPerLink: number;
  voiceTier: HardwareVoiceTier;
  accentIndex: number;
  regionIndex: number;
}

export interface BrainAxonNetworkSpec {
  flightCamCurve: CatmullRomCurve3;
  flightTargetCurve: CatmullRomCurve3;
  primaryAxonCurve: CatmullRomCurve3;
  primaryAxonTube: BufferGeometry;
  primaryInnerCoresGeo: BufferGeometry;
  backboneSpanRanges: readonly [number, number][];
  collateralAxons: CollateralAxonSpec[];
  stepRingGeo: BufferGeometry;
  beaconMatrices: Matrix4[];
  ambientNodesGeo: BufferGeometry;
  ambientLinesGeo: BufferGeometry;
}

const ENTRY_CAM_POS = new Vector3(0, 3.15, 1.95);
const ENTRY_TARGET = new Vector3(0, -0.35, -0.04);

export function buildFlightCurves(): FlightCurvesSpec {
  const camPoints: Vector3[] = [ENTRY_CAM_POS.clone()];
  const targetPoints: Vector3[] = [ENTRY_TARGET.clone()];

  for (const region of BRAIN_REGIONS) {
    const anchor = new Vector3(
      region.anchor3D[0],
      region.anchor3D[1],
      region.anchor3D[2]
    );
    const cam = anchor
      .clone()
      .add(
        new Vector3(
          region.vantageOffset3D[0],
          region.vantageOffset3D[1],
          region.vantageOffset3D[2]
        )
      );
    camPoints.push(cam);
    targetPoints.push(anchor);
  }

  return {
    flightCamCurve: new CatmullRomCurve3(camPoints, false, "centripetal", 0.5),
    flightTargetCurve: new CatmullRomCurve3(
      targetPoints,
      false,
      "centripetal",
      0.5
    ),
  };
}

function buildOffsetCoreBundle(
  curve: CatmullRomCurve3,
  strandCount: number,
  orbitRadius: number,
  coreRadius: number,
  tubularSegs: number,
  radialSegs: number
): BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const parts: BufferGeometry[] = [];
  const P = new Vector3();

  for (let s = 0; s < strandCount; s++) {
    const pts: Vector3[] = [];
    const angle = (s / strandCount) * Math.PI * 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      curve.getPointAt(t, P);
      const offset = P.clone()
        .addScaledVector(frames.normals[i], cosA * orbitRadius)
        .addScaledVector(frames.binormals[i], sinA * orbitRadius);
      pts.push(offset);
    }

    const coreCurve = new CatmullRomCurve3(pts, false, "centripetal", 0.5);
    parts.push(
      buildTaperedTube(
        coreCurve,
        tubularSegs,
        radialSegs,
        coreRadius,
        coreRadius,
        0,
        1
      )
    );
  }

  return parts.length === 1 ? parts[0] : mergePartsWithUV(parts);
}

function findClosestCurveU(curve: CatmullRomCurve3, target: Vector3): number {
  const samples = 240;
  let bestU = 0;
  let bestDistSq = Infinity;
  const pt = new Vector3();
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    curve.getPointAt(u, pt);
    const dSq = pt.distanceToSquared(target);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestU = u;
    }
  }
  return bestU;
}

function buildMachinedStepRingGeo(): BufferGeometry {
  // Two-part precision collar: dark sleet-metal outer sleeve (uv.y = 0.2) + recessed optical resonator band (uv.y = 0.85)
  const sleeve = new CylinderGeometry(0.024, 0.024, 0.017, 16, 1, false);
  const sleeveUv = sleeve.getAttribute("uv");
  for (let i = 0; i < sleeveUv.count; i++) {
    sleeveUv.setY(i, 0.2);
  }
  sleeveUv.needsUpdate = true;

  const band = new CylinderGeometry(0.0256, 0.0256, 0.0055, 16, 1, false);
  const bandUv = band.getAttribute("uv");
  for (let i = 0; i < bandUv.count; i++) {
    bandUv.setY(i, 0.85);
  }
  bandUv.needsUpdate = true;

  return mergePartsWithUV([sleeve, band]);
}

function isNearAnyChipAnchor(x: number, z: number, minRadiusSq: number): boolean {
  for (let i = 0; i < BRAIN_REGIONS.length; i++) {
    const a = BRAIN_REGIONS[i].anchor3D;
    const dx = x - a[0];
    const dz = z - a[2];
    if (dx * dx + dz * dz < minRadiusSq) {
      return true;
    }
  }
  return false;
}

function buildStructuredBackplaneLattice(isMobile: boolean): {
  ambientLinesGeo: BufferGeometry;
  ambientNodesGeo: BufferGeometry;
} {
  const planes = isMobile ? [-0.62, -1.78] : [-0.58, -1.36, -2.18];
  const lineCoords: number[] = [];
  const lineProgress: number[] = [];
  const viaCoords: number[] = [];
  const viaPhases: number[] = [];

  const pushSeg = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    p0: number,
    p1: number
  ) => {
    lineCoords.push(ax, ay, az, bx, by, bz);
    lineProgress.push(p0, p1);
  };

  const pushVia = (vx: number, vy: number, vz: number, seed: number) => {
    viaCoords.push(vx, vy, vz);
    viaPhases.push(seededRandom(seed));
  };

  const keepOutSq = 0.86 * 0.86;

  for (let pi = 0; pi < planes.length; pi++) {
    const y = planes[pi];
    const laneCount = isMobile ? 6 : 9;

    // Longitudinal 90° -> 45° -> 90° multi-lane PCB bus corridors
    for (let li = 0; li < laneCount; li++) {
      const laneIdx = li - (laneCount - 1) * 0.5;
      const baseX = laneIdx * 0.72 + (pi - 1) * 0.18;
      const zStart = -3.0 + (li % 3) * 0.35;
      const zBend = -0.35 + ((li + pi) % 5) * 0.85;
      const chamferLen = 0.38 + (li % 2) * 0.18;
      const xShift = (li % 2 === 0 ? 1 : -1) * chamferLen;
      const zEnd = 5.25 - ((li + pi) % 2) * 0.4;

      const pairs = isMobile ? [0] : [-0.032, 0.032];
      for (let pairIdx = 0; pairIdx < pairs.length; pairIdx++) {
        const off = pairs[pairIdx];
        const x0 = baseX + off;
        const x1 = baseX + xShift + off;

        const pts: [number, number][] = [
          [x0, zStart],
          [x0, zBend],
          [x1, zBend + chamferLen],
          [x1, zEnd],
        ];

        for (let s = 0; s < pts.length - 1; s++) {
          const [sx, sz] = pts[s];
          const [ex, ez] = pts[s + 1];
          // Subdivide each straight/45° segment cleanly and skip segments crossing chip clearance
          const subSteps = 6;
          for (let k = 0; k < subSteps; k++) {
            const t0 = k / subSteps;
            const t1 = (k + 1) / subSteps;
            const mx = sx + (ex - sx) * ((t0 + t1) * 0.5);
            const mz = sz + (ez - sz) * ((t0 + t1) * 0.5);
            if (isNearAnyChipAnchor(mx, mz, keepOutSq)) continue;

            const ax = sx + (ex - sx) * t0;
            const az = sz + (ez - sz) * t0;
            const bx = sx + (ex - sx) * t1;
            const bz = sz + (ez - sz) * t1;
            const prog0 = (s + t0) / (pts.length - 1);
            const prog1 = (s + t1) / (pts.length - 1);
            pushSeg(ax, y, az, bx, y, bz, prog0, prog1);
          }

          if (pairIdx === 0 && !isNearAnyChipAnchor(ex, ez, keepOutSq)) {
            pushVia(ex, y, ez, pi * 71 + li * 17 + s * 5);
          }
        }
      }
    }

    // Orthogonal transverse crossbar buses bridging longitudinal columns
    const crossRows = isMobile ? 4 : 6;
    for (let ri = 0; ri < crossRows; ri++) {
      const baseZ = -2.2 + ri * 1.32 + pi * 0.22;
      const xStart = -3.45 + (ri % 2) * 0.3;
      const xBend = -0.6 + ((ri + pi) % 3) * 0.55;
      const chamferLen = 0.34;
      const zShift = (ri % 2 === 0 ? 1 : -1) * chamferLen;
      const xEnd = 3.45 - ((ri + 1) % 2) * 0.3;

      const pts: [number, number][] = [
        [xStart, baseZ],
        [xBend, baseZ],
        [xBend + chamferLen, baseZ + zShift],
        [xEnd, baseZ + zShift],
      ];

      for (let s = 0; s < pts.length - 1; s++) {
        const [sx, sz] = pts[s];
        const [ex, ez] = pts[s + 1];
        const subSteps = 6;
        for (let k = 0; k < subSteps; k++) {
          const t0 = k / subSteps;
          const t1 = (k + 1) / subSteps;
          const mx = sx + (ex - sx) * ((t0 + t1) * 0.5);
          const mz = sz + (ez - sz) * ((t0 + t1) * 0.5);
          if (isNearAnyChipAnchor(mx, mz, keepOutSq)) continue;

          pushSeg(
            sx + (ex - sx) * t0,
            y,
            sz + (ez - sz) * t0,
            sx + (ex - sx) * t1,
            y,
            sz + (ez - sz) * t1,
            (s + t0) / 3,
            (s + t1) / 3
          );
        }
        if (!isNearAnyChipAnchor(ex, ez, keepOutSq)) {
          pushVia(ex, y, ez, pi * 97 + ri * 23 + s * 11);
        }
      }
    }
  }

  const ambientLinesGeo = new BufferGeometry();
  ambientLinesGeo.setAttribute(
    "position",
    new Float32BufferAttribute(new Float32Array(lineCoords), 3)
  );
  ambientLinesGeo.setAttribute(
    "aTraceProgress",
    new Float32BufferAttribute(new Float32Array(lineProgress), 1)
  );

  const ambientNodesGeo = new BufferGeometry();
  ambientNodesGeo.setAttribute(
    "position",
    new Float32BufferAttribute(new Float32Array(viaCoords), 3)
  );
  ambientNodesGeo.setAttribute(
    "aViaPhase",
    new Float32BufferAttribute(new Float32Array(viaPhases), 1)
  );

  return { ambientLinesGeo, ambientNodesGeo };
}

function dockEndpointToChipPerimeter(
  fromAnchor: readonly [number, number, number],
  towardPoint: Vector3,
  dockRadius = 0.46
): Vector3 {
  const origin = new Vector3(fromAnchor[0], fromAnchor[1], fromAnchor[2]);
  const dir = towardPoint.clone().sub(origin);
  dir.y = 0;
  if (dir.lengthSq() > 1e-4) {
    dir.normalize();
  } else {
    dir.set(0, 0, 1);
  }
  return origin.addScaledVector(dir, dockRadius).setY(fromAnchor[1] - 0.025);
}

export function buildBrainAxonNetwork(isMobile: boolean): BrainAxonNetworkSpec {
  const { flightCamCurve, flightTargetCurve } = buildFlightCurves();
  const axonWaypoints: Vector3[] = [new Vector3(0, 0.24, -0.04)];
  const beaconMatrices: Matrix4[] = [];

  for (const region of BRAIN_REGIONS) {
    const anchor = new Vector3(
      region.anchor3D[0],
      region.anchor3D[1],
      region.anchor3D[2]
    );
    axonWaypoints.push(anchor);
    beaconMatrices.push(new Matrix4().makeTranslation(anchor.x, anchor.y, anchor.z));
  }

  const primaryAxonCurve = new CatmullRomCurve3(
    axonWaypoints,
    false,
    "centripetal",
    0.5
  );
  const primaryAxonTube = new TubeGeometry(
    primaryAxonCurve,
    isMobile ? 160 : 240,
    0.018,
    14,
    false
  );
  const primaryInnerCoresGeo = buildOffsetCoreBundle(
    primaryAxonCurve,
    3,
    0.0072,
    0.0034,
    isMobile ? 130 : 200,
    6
  );

  // Compute exact normalized arc-length intervals for the 8 inter-stop backbone spans
  const waypointUs = axonWaypoints.map((pt) =>
    findClosestCurveU(primaryAxonCurve, pt)
  );
  const backboneSpanRanges: [number, number][] = [];
  for (let i = 0; i < waypointUs.length - 1; i++) {
    backboneSpanRanges.push([waypointUs[i], waypointUs[i + 1]]);
  }

  const collateralSpecDefs: {
    id: string;
    fromIdx: number;
    toIdx: number;
    mid: Vector3;
    voiceTier: "collateralA" | "collateralB";
  }[] = [
    {
      id: "stop1-stop3",
      fromIdx: 0,
      toIdx: 2,
      mid: new Vector3(-0.68, -0.72, 0.22),
      voiceTier: "collateralA",
    },
    {
      id: "stop2-stop4",
      fromIdx: 1,
      toIdx: 3,
      mid: new Vector3(-0.42, -0.88, -1.04),
      voiceTier: "collateralB",
    },
    {
      id: "stop1-stop5",
      fromIdx: 0,
      toIdx: 4,
      mid: new Vector3(0.76, -0.88, 1.32),
      voiceTier: "collateralA",
    },
    {
      id: "stop4-stop6",
      fromIdx: 3,
      toIdx: 5,
      mid: new Vector3(-1.82, -1.46, 0.92),
      voiceTier: "collateralB",
    },
    {
      id: "stop5-stop7",
      fromIdx: 4,
      toIdx: 6,
      mid: new Vector3(1.14, -1.54, 3.32),
      voiceTier: "collateralA",
    },
    {
      id: "stop6-stop8",
      fromIdx: 5,
      toIdx: 7,
      mid: new Vector3(-0.46, -1.94, 3.08),
      voiceTier: "collateralB",
    },
  ];

  const collateralAxons: CollateralAxonSpec[] = collateralSpecDefs.map((def) => {
    const startPt = dockEndpointToChipPerimeter(
      BRAIN_REGIONS[def.fromIdx].anchor3D,
      def.mid,
      0.46
    );
    const endPt = dockEndpointToChipPerimeter(
      BRAIN_REGIONS[def.toIdx].anchor3D,
      def.mid,
      0.46
    );
    const curve = new CatmullRomCurve3(
      [startPt, def.mid, endPt],
      false,
      "centripetal",
      0.5
    );
    const tubeGeo = new TubeGeometry(curve, isMobile ? 56 : 84, 0.011, 10, false);
    const innerCoreGeo = buildOffsetCoreBundle(
      curve,
      2,
      0.0038,
      0.0024,
      isMobile ? 48 : 72,
      6
    );

    return {
      id: def.id,
      tubeGeo,
      innerCoreGeo,
      curve,
      regionIndex: def.toIdx,
      accentIndex: ACCENT_INDEX_MAP[BRAIN_REGIONS[def.toIdx].accent],
      voiceTier: def.voiceTier,
    };
  });

  const stepRingGeo = buildMachinedStepRingGeo();
  const { ambientLinesGeo, ambientNodesGeo } = buildStructuredBackplaneLattice(isMobile);

  return {
    flightCamCurve,
    flightTargetCurve,
    primaryAxonCurve,
    primaryAxonTube,
    primaryInnerCoresGeo,
    backboneSpanRanges,
    collateralAxons,
    stepRingGeo,
    beaconMatrices,
    ambientNodesGeo,
    ambientLinesGeo,
  };
}

// ── Dynamic Musical Step-Ring & Packet-Slot Quantizer (< 0.15ms on preset change) ──

const RING_UP = new Vector3(0, 1, 0);
const RING_POS = new Vector3();
const RING_TAN = new Vector3();
const RING_QUAT = new Quaternion();
const RING_SCALE = new Vector3(1, 1, 1);
const RING_MAT = new Matrix4();

export function populateMusicalLinkageLayout(
  network: BrainAxonNetworkSpec,
  preset: SymphonyPreset,
  outRingMatrices: Float32Array,
  outRingMeta: Float32Array,
  outPacketSlots: MusicalPacketSlot[]
): { ringCount: number; slotCount: number } {
  let ringCount = 0;
  outPacketSlots.length = 0;

  const somaClearanceSq = 0.39 * 0.39;

  // 1. Primary 8-span Optical Backbone (Voice: "backbone")
  const backboneSteps = preset.voices.backbone.stepsPerLink;
  for (let spanIdx = 0; spanIdx < network.backboneSpanRanges.length; spanIdx++) {
    const [uStart, uEnd] = network.backboneSpanRanges[spanIdx];
    const regionIdx = Math.min(BRAIN_REGIONS.length - 1, spanIdx);
    const accentIndex = ACCENT_INDEX_MAP[BRAIN_REGIONS[regionIdx].accent];

    for (let k = 0; k < backboneSteps; k++) {
      const frac = k / backboneSteps;
      const u = uStart + frac * (uEnd - uStart);

      if (outPacketSlots.length < MAX_PACKET_SLOTS) {
        outPacketSlots.push({
          curve: network.primaryAxonCurve,
          uStart,
          uEnd,
          stepIndex: k,
          stepsPerLink: backboneSteps,
          voiceTier: "backbone",
          accentIndex,
          regionIndex: regionIdx,
        });
      }

      if (ringCount >= MAX_STEP_RINGS) continue;
      network.primaryAxonCurve.getPointAt(u, RING_POS);

      let insideChip = false;
      for (let r = 0; r < BRAIN_REGIONS.length; r++) {
        const a = BRAIN_REGIONS[r].anchor3D;
        const dx = RING_POS.x - a[0];
        const dy = RING_POS.y - a[1];
        const dz = RING_POS.z - a[2];
        if (dx * dx + dy * dy + dz * dz < somaClearanceSq) {
          insideChip = true;
          break;
        }
      }
      if (insideChip) continue;

      network.primaryAxonCurve.getTangentAt(u, RING_TAN).normalize();
      RING_QUAT.setFromUnitVectors(RING_UP, RING_TAN);
      const isDownbeat = k === 0 ? 1 : 0;
      const sc = isDownbeat ? 1.24 : 0.96;
      RING_SCALE.set(sc, isDownbeat ? 1.35 : 1.0, sc);
      RING_MAT.compose(RING_POS, RING_QUAT, RING_SCALE);
      RING_MAT.toArray(outRingMatrices, ringCount * 16);

      const metaBase = ringCount * 4;
      outRingMeta[metaBase] = frac;
      outRingMeta[metaBase + 1] = 0; // voiceId 0 = backbone
      outRingMeta[metaBase + 2] = isDownbeat;
      outRingMeta[metaBase + 3] = accentIndex;
      ringCount++;
    }
  }

  // 2. 6 Collateral Conduits (Voices: "collateralA" & "collateralB")
  for (let ci = 0; ci < network.collateralAxons.length; ci++) {
    const col = network.collateralAxons[ci];
    const colSteps = preset.voices[col.voiceTier].stepsPerLink;
    const voiceId = col.voiceTier === "collateralA" ? 1 : 2;

    for (let k = 0; k < colSteps; k++) {
      const frac = k / colSteps;
      if (outPacketSlots.length < MAX_PACKET_SLOTS) {
        outPacketSlots.push({
          curve: col.curve,
          uStart: 0.02,
          uEnd: 0.98,
          stepIndex: k,
          stepsPerLink: colSteps,
          voiceTier: col.voiceTier,
          accentIndex: col.accentIndex,
          regionIndex: col.regionIndex,
        });
      }

      if (ringCount >= MAX_STEP_RINGS || k === 0) continue; // Endpoints dock cleanly at chip couplers
      const u = 0.02 + frac * 0.96;
      col.curve.getPointAt(u, RING_POS);
      col.curve.getTangentAt(u, RING_TAN).normalize();
      RING_QUAT.setFromUnitVectors(RING_UP, RING_TAN);
      RING_SCALE.set(0.7, 0.85, 0.7);
      RING_MAT.compose(RING_POS, RING_QUAT, RING_SCALE);
      RING_MAT.toArray(outRingMatrices, ringCount * 16);

      const metaBase = ringCount * 4;
      outRingMeta[metaBase] = frac;
      outRingMeta[metaBase + 1] = voiceId;
      outRingMeta[metaBase + 2] = 0;
      outRingMeta[metaBase + 3] = col.accentIndex;
      ringCount++;
    }
  }

  return { ringCount, slotCount: outPacketSlots.length };
}

// ── Unified Camera Pose Sampler (`continuousStop ∈ [0, 8.48]`) ─────────────

const TMP_VIEW_DIR = new Vector3();
const TMP_RIGHT = new Vector3();
const TMP_UP = new Vector3();
const WORLD_UP = new Vector3(0, 1, 0);

function clampNum(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstepNum(edge0: number, edge1: number, x: number): number {
  const t = clampNum((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function sampleCameraPoseAtStop(
  continuousStop: number,
  readingBlend: number,
  aspect: number,
  isMobile: boolean,
  curves: Pick<BrainAxonNetworkSpec, "flightCamCurve" | "flightTargetCurve">,
  outCamPos: Vector3,
  outTarget: Vector3
): void {
  const safeAspect = Math.max(0.28, aspect);
  const dist = 13.4 * Math.max(1, 1.22 / safeAspect);

  const heroMorphT = clampNum(continuousStop / 0.34, 0, 1);
  const desktopFactor = isMobile ? 0 : smoothstepNum(1.05, 1.45, safeAspect);
  // Sculptural 3/4 oblique perspective (38° pitch, -20° yaw) revealing full 3D vault & cerebellum depth
  const dorsalShiftX = -1.75 * desktopFactor * (1 - heroMorphT * 0.65);
  const pitchDeg = 38 + (40 - 38) * heroMorphT;
  const yawDeg = -20 * (1 - heroMorphT);
  const portraitShift = safeAspect < 0.85 ? 0.55 : 0.0;
  const dorsalTargetY = 0.36 + heroMorphT * 0.20 + portraitShift;
  const dorsalTargetZ = 0.14 * (1 - heroMorphT * 0.5);
  const pitchRad = (pitchDeg * Math.PI) / 180;
  const yawRad = (yawDeg * Math.PI) / 180;

  const horizDist = dist * Math.cos(pitchRad);
  const dorsalPosX = dorsalShiftX + horizDist * Math.sin(yawRad);
  const dorsalPosY = dorsalTargetY + dist * Math.sin(pitchRad);
  const dorsalPosZ = dorsalTargetZ + horizDist * Math.cos(yawRad);

  if (continuousStop <= 0.22) {
    outCamPos.set(dorsalPosX, dorsalPosY, dorsalPosZ);
    outTarget.set(dorsalShiftX, dorsalTargetY, dorsalTargetZ);
    return;
  }

  let curveStop = 0.48;
  if (continuousStop <= 1.0) {
    curveStop = continuousStop;
  } else {
    const k = Math.min(8, Math.floor(continuousStop));
    const frac = continuousStop - k;
    if (k >= 8) {
      curveStop = 8.0;
    } else if (frac <= 0.48) {
      curveStop = k + (frac / 0.48) * 0.14;
    } else {
      curveStop = k + 0.14 + ((frac - 0.48) / 0.52) * 0.86;
    }
  }

  const uCurve =
    curveStop <= 1.0
      ? clampNum(((curveStop - 0.48) / 0.52) / 8, 0, 1 / 8)
      : clampNum(curveStop / 8, 1 / 8, 1);

  const splinePos = curves.flightCamCurve.getPoint(uCurve);
  const splineTarget = curves.flightTargetCurve.getPoint(uCurve);

  if (isMobile || safeAspect < 0.85) {
    TMP_VIEW_DIR.subVectors(splinePos, splineTarget);
    splinePos.copy(splineTarget).addScaledVector(TMP_VIEW_DIR, 1.24);
  }

  if (readingBlend > 0.005) {
    const regionIdx = clampNum(Math.round(curveStop) - 1, 0, BRAIN_REGIONS.length - 1);
    const framing: SectionFramingMode = BRAIN_REGIONS[regionIdx].framingMode;

    TMP_VIEW_DIR.subVectors(splineTarget, splinePos).normalize();
    TMP_RIGHT.crossVectors(TMP_VIEW_DIR, WORLD_UP).normalize();
    TMP_UP.crossVectors(TMP_RIGHT, TMP_VIEW_DIR).normalize();

    if (!isMobile && safeAspect >= 1.02) {
      if (framing === "split-right") {
        splineTarget.addScaledVector(TMP_RIGHT, 0.84 * readingBlend);
        splinePos.addScaledVector(TMP_RIGHT, 0.58 * readingBlend);
      } else if (framing === "split-left") {
        splineTarget.addScaledVector(TMP_RIGHT, -0.84 * readingBlend);
        splinePos.addScaledVector(TMP_RIGHT, -0.58 * readingBlend);
      } else if (framing === "crown-wide") {
        splineTarget.addScaledVector(TMP_UP, -0.28 * readingBlend);
        splinePos.addScaledVector(TMP_VIEW_DIR, -0.36 * readingBlend);
      } else if (framing === "terminal-dock") {
        splineTarget.addScaledVector(TMP_UP, -0.38 * readingBlend);
      }
    } else {
      splineTarget.addScaledVector(TMP_UP, -0.18 * readingBlend);
    }
  }

  const diveBlend = smoothstepNum(0.22, 0.62, continuousStop);
  outCamPos.set(dorsalPosX, dorsalPosY, dorsalPosZ).lerp(splinePos, diveBlend);
  outTarget.set(dorsalShiftX, dorsalTargetY, dorsalTargetZ).lerp(splineTarget, diveBlend);
}
