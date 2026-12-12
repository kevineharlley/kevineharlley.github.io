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

export const MAX_STEP_RINGS = 32;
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
  spanRanges: readonly [number, number][];
  spanRegionIndices: readonly number[];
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
  // Slim precision repeater collar: dark metal sleeve (uv.y = 0.2) + narrow optical resonator band (uv.y = 0.85)
  const sleeve = new CylinderGeometry(0.02, 0.02, 0.01, 16, 1, false);
  const sleeveUv = sleeve.getAttribute("uv");
  for (let i = 0; i < sleeveUv.count; i++) {
    sleeveUv.setY(i, 0.2);
  }
  sleeveUv.needsUpdate = true;

  const band = new CylinderGeometry(0.0212, 0.0212, 0.0036, 16, 1, false);
  const bandUv = band.getAttribute("uv");
  for (let i = 0; i < bandUv.count; i++) {
    bandUv.setY(i, 0.85);
  }
  bandUv.needsUpdate = true;

  return mergePartsWithUV([sleeve, band]);
}

function isNearAnyChipSoma(pos: Vector3, minRadiusSq: number): boolean {
  for (let r = 0; r < BRAIN_REGIONS.length; r++) {
    const a = BRAIN_REGIONS[r].anchor3D;
    const dx = pos.x - a[0];
    const dy = pos.y - a[1];
    const dz = pos.z - a[2];
    if (dx * dx + dy * dy + dz * dz < minRadiusSq) {
      return true;
    }
  }
  return false;
}

function buildStructuredBackplaneLattice(isMobile: boolean): {
  ambientLinesGeo: BufferGeometry;
  ambientNodesGeo: BufferGeometry;
} {
  // Single quiet floor datum at y = -2.55 (strictly below all 6 stop packages)
  const floorY = -2.55;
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

  // Continuous West (-X) and East (+X) flanking 45°-octilinear bus highways (|x| ∈ [1.8, 3.2], zero chopped stubs)
  const lanesPerSide = isMobile ? 3 : 4;
  for (const side of [-1, 1] as const) {
    for (let li = 0; li < lanesPerSide; li++) {
      const baseX = side * (1.92 + li * 0.34);
      const zStart = -2.6;
      const zBend1 = 0.25 + li * 0.38;
      const chamferLen = 0.28;
      const xMid = baseX + side * chamferLen;
      const zBend2 = 2.85 + li * 0.24;
      const zEnd = 5.25;

      const pairs = isMobile ? [0] : [-0.028, 0.028];
      for (let pairIdx = 0; pairIdx < pairs.length; pairIdx++) {
        const off = pairs[pairIdx];
        const pts: [number, number][] = [
          [baseX + off, zStart],
          [baseX + off, zBend1],
          [xMid + off, zBend1 + chamferLen],
          [xMid + off, zBend2],
          [baseX + off, zBend2 + chamferLen],
          [baseX + off, zEnd],
        ];

        for (let s = 0; s < pts.length - 1; s++) {
          const [sx, sz] = pts[s];
          const [ex, ez] = pts[s + 1];
          pushSeg(
            sx,
            floorY,
            sz,
            ex,
            floorY,
            ez,
            s / (pts.length - 1),
            (s + 1) / (pts.length - 1)
          );
          if (pairIdx === 0 && s > 0 && s < pts.length - 1) {
            pushVia(ex, floorY, ez, (side + 2) * 53 + li * 17 + s * 7);
          }
        }
      }
    }
  }

  // Quiet outer flanking transverse tie bars linking West & East bus shoulders at Z ends
  const crossBars: [number, number, number, number, number][] = [
    [-3.15, -2.6, -1.92, -2.6, 1],
    [1.92, -2.6, 3.15, -2.6, 2],
    [-3.15, 5.25, -1.92, 5.25, 3],
    [1.92, 5.25, 3.15, 5.25, 4],
  ];
  for (const [ax, az, bx, bz, seed] of crossBars) {
    pushSeg(ax, floorY, az, bx, floorY, bz, 0.0, 1.0);
    pushVia(ax, floorY, az, seed * 31);
    pushVia(bx, floorY, bz, seed * 47);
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

function getVentralDockPoint(
  regionIdx: number,
  offsetX = 0,
  offsetY = -0.14,
  offsetZ = 0
): Vector3 {
  const a = BRAIN_REGIONS[regionIdx].anchor3D;
  return new Vector3(a[0] + offsetX, a[1] + offsetY, a[2] + offsetZ);
}

export function buildBrainAxonNetwork(isMobile: boolean): BrainAxonNetworkSpec {
  const { flightCamCurve, flightTargetCurve } = buildFlightCurves();
  const axonWaypoints: Vector3[] = [new Vector3(0, 0.2, -0.04)];
  const beaconMatrices: Matrix4[] = [];

  for (let i = 0; i < BRAIN_REGIONS.length; i++) {
    const a = BRAIN_REGIONS[i].anchor3D;
    beaconMatrices.push(new Matrix4().makeTranslation(a[0], a[1], a[2]));
    axonWaypoints.push(getVentralDockPoint(i, 0, -0.14, 0));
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

  const waypointUs = axonWaypoints.map((pt) =>
    findClosestCurveU(primaryAxonCurve, pt)
  );
  const backboneSpanRanges: [number, number][] = [];
  for (let i = 0; i < waypointUs.length - 1; i++) {
    backboneSpanRanges.push([waypointUs[i], waypointUs[i + 1]]);
  }

  // 2 Non-Crossing Bilateral Express Trunks:
  //   • West (-X, collateralA): Stop 0 -> 2 -> 3 -> 5
  //   • East (+X, collateralB): Stop 0 -> 1 -> 4 -> 5
  const expressDefs: {
    id: string;
    stopIndices: number[];
    offsetX: number;
    voiceTier: "collateralA" | "collateralB";
  }[] = [
    {
      id: "west-express",
      stopIndices: [0, 2, 3, 5],
      offsetX: -0.12,
      voiceTier: "collateralA",
    },
    {
      id: "east-express",
      stopIndices: [0, 1, 4, 5],
      offsetX: 0.12,
      voiceTier: "collateralB",
    },
  ];

  const collateralAxons: CollateralAxonSpec[] = expressDefs.map((def) => {
    const dockPts = def.stopIndices.map((idx) =>
      getVentralDockPoint(idx, def.offsetX, -0.14, 0)
    );
    const curve = new CatmullRomCurve3(dockPts, false, "centripetal", 0.5);
    const tubeGeo = new TubeGeometry(curve, isMobile ? 96 : 144, 0.011, 10, false);
    const innerCoreGeo = buildOffsetCoreBundle(
      curve,
      2,
      0.0038,
      0.0024,
      isMobile ? 80 : 120,
      6
    );

    const dockUs = dockPts.map((pt) => findClosestCurveU(curve, pt));
    const spanRanges: [number, number][] = [];
    const spanRegionIndices: number[] = [];
    for (let s = 0; s < dockUs.length - 1; s++) {
      spanRanges.push([dockUs[s], dockUs[s + 1]]);
      spanRegionIndices.push(def.stopIndices[s + 1]);
    }
    const endIdx = def.stopIndices[def.stopIndices.length - 1];

    return {
      id: def.id,
      tubeGeo,
      innerCoreGeo,
      curve,
      spanRanges,
      spanRegionIndices,
      regionIndex: endIdx,
      accentIndex: ACCENT_INDEX_MAP[BRAIN_REGIONS[endIdx].accent],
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

  const somaClearanceSq = 0.65 * 0.65;

  // 1. Primary Optical Backbone (Voice: "backbone")
  const backboneSteps = preset.voices.backbone.stepsPerLink;
  const backboneMidStep = Math.floor(backboneSteps * 0.5);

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

      // Slim coupler stations only at downbeat & mid-span repeater (<= 2 per span)
      if (k !== 0 && k !== backboneMidStep) continue;
      if (ringCount >= MAX_STEP_RINGS) continue;

      network.primaryAxonCurve.getPointAt(u, RING_POS);
      if (isNearAnyChipSoma(RING_POS, somaClearanceSq)) continue;

      network.primaryAxonCurve.getTangentAt(u, RING_TAN).normalize();
      RING_QUAT.setFromUnitVectors(RING_UP, RING_TAN);
      const isDownbeat = k === 0 ? 1 : 0;
      const sc = isDownbeat ? 1.12 : 0.92;
      RING_SCALE.set(sc, isDownbeat ? 1.2 : 0.95, sc);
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

  // 2. 2 Bilateral Express Trunks (Voices: "collateralA" West & "collateralB" East)
  for (let ci = 0; ci < network.collateralAxons.length; ci++) {
    const col = network.collateralAxons[ci];
    const colSteps = preset.voices[col.voiceTier].stepsPerLink;
    const colMidStep = Math.floor(colSteps * 0.5);
    const voiceId = col.voiceTier === "collateralA" ? 1 : 2;

    for (let sIdx = 0; sIdx < col.spanRanges.length; sIdx++) {
      const [uStart, uEnd] = col.spanRanges[sIdx];
      const targetRegionIdx = col.spanRegionIndices[sIdx] ?? col.regionIndex;
      const spanAccent = ACCENT_INDEX_MAP[BRAIN_REGIONS[targetRegionIdx].accent];

      for (let k = 0; k < colSteps; k++) {
        const frac = k / colSteps;
        if (outPacketSlots.length < MAX_PACKET_SLOTS) {
          outPacketSlots.push({
            curve: col.curve,
            uStart,
            uEnd,
            stepIndex: k,
            stepsPerLink: colSteps,
            voiceTier: col.voiceTier,
            accentIndex: spanAccent,
            regionIndex: targetRegionIdx,
          });
        }

        // 1 slim mid-span repeater collar per express segment (clear of all chip somas)
        if (k !== colMidStep || ringCount >= MAX_STEP_RINGS) continue;
        const u = uStart + frac * (uEnd - uStart);
        col.curve.getPointAt(u, RING_POS);
        if (isNearAnyChipSoma(RING_POS, somaClearanceSq)) continue;

        col.curve.getTangentAt(u, RING_TAN).normalize();
        RING_QUAT.setFromUnitVectors(RING_UP, RING_TAN);
        RING_SCALE.set(0.68, 0.82, 0.68);
        RING_MAT.compose(RING_POS, RING_QUAT, RING_SCALE);
        RING_MAT.toArray(outRingMatrices, ringCount * 16);

        const metaBase = ringCount * 4;
        outRingMeta[metaBase] = frac;
        outRingMeta[metaBase + 1] = voiceId;
        outRingMeta[metaBase + 2] = 0;
        outRingMeta[metaBase + 3] = spanAccent;
        ringCount++;
      }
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

function hermiteInterp(
  x: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  d0: number,
  d1: number
): number {
  const h = Math.max(1e-5, x1 - x0);
  const t = clampNum((x - x0) / h, 0, 1);
  const t2 = t * t;
  const omt = 1 - t;
  const h00 = (1 + 2 * t) * omt * omt;
  const h10 = t * omt * omt;
  const h01 = t2 * (3 - 2 * t);
  const h11 = t2 * (t - 1);
  return h00 * y0 + h10 * h * d0 + h01 * y1 + h11 * h * d1;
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

  const totalStops = BRAIN_REGIONS.length;
  let curveStop = 0.48;
  if (continuousStop <= 1.0) {
    curveStop = continuousStop;
  } else {
    const k = Math.min(totalStops, Math.floor(continuousStop));
    const frac = continuousStop - k;
    if (k >= totalStops) {
      curveStop = totalStops;
    } else if (frac <= 0.48) {
      // C1 cubic Hermite: gentle drift across reading body -> continuous slope at 0.48
      curveStop = k + hermiteInterp(frac, 0, 0.48, 0, 0.22, 0.32, 0.64);
    } else {
      curveStop = k + hermiteInterp(frac, 0.48, 1.0, 0.22, 1.0, 0.64, 0.32);
    }
  }

  const uCurve =
    curveStop <= 1.0
      ? clampNum(((curveStop - 0.48) / 0.52) / totalStops, 0, 1 / totalStops)
      : clampNum(curveStop / totalStops, 1 / totalStops, 1);

  const splinePos = curves.flightCamCurve.getPoint(uCurve);
  const splineTarget = curves.flightTargetCurve.getPoint(uCurve);

  if (isMobile || safeAspect < 0.85) {
    TMP_VIEW_DIR.subVectors(splinePos, splineTarget);
    splinePos.copy(splineTarget).addScaledVector(TMP_VIEW_DIR, 1.24);
  }

  if (readingBlend > 0.005) {
    const regionIdx = clampNum(Math.round(curveStop) - 1, 0, totalStops - 1);
    const framing: SectionFramingMode = BRAIN_REGIONS[regionIdx].framingMode;

    TMP_VIEW_DIR.subVectors(splineTarget, splinePos).normalize();
    TMP_RIGHT.crossVectors(TMP_VIEW_DIR, WORLD_UP).normalize();
    TMP_UP.crossVectors(TMP_RIGHT, TMP_VIEW_DIR).normalize();

    if (!isMobile && safeAspect >= 1.02) {
      if (framing === "split-right") {
        splineTarget.addScaledVector(TMP_RIGHT, 0.76 * readingBlend);
        splinePos.addScaledVector(TMP_RIGHT, 0.52 * readingBlend);
      } else if (framing === "split-left") {
        splineTarget.addScaledVector(TMP_RIGHT, -0.76 * readingBlend);
        splinePos.addScaledVector(TMP_RIGHT, -0.52 * readingBlend);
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
