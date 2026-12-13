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
import {
  BRAIN_MACRO_SCALE,
  HERO_REF_DIST,
  computeHeroStageLayout,
  seededRandom,
} from "../brainContours";
import { ACCENT_INDEX_MAP } from "../types";
import {
  buildTaperedTube,
  mergePartsWithUV,
} from "./neuronParts";

export const MAX_STEP_RINGS = 64;
export const MAX_PACKET_SLOTS = 256;

export interface FlightCurvesSpec {
  flightCamCurve: CatmullRomCurve3;
  flightTargetCurve: CatmullRomCurve3;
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
  cranialMezzanineCurve: CatmullRomCurve3;
  stepRingGeo: BufferGeometry;
  ambientNodesGeo: BufferGeometry;
  ambientLinesGeo: BufferGeometry;
}

const ENTRY_CAM_POS = new Vector3(0, 5.45, 2.25);
const ENTRY_TARGET = new Vector3(0, 2.25, 1.65);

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

function buildParallelRibbonCoreBundle(
  curve: CatmullRomCurve3,
  laneCount: number,
  lanePitch: number,
  coreRadius: number,
  tubularSegs: number,
  radialSegs: number
): BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const parts: BufferGeometry[] = [];
  const P = new Vector3();
  const mid = (laneCount - 1) * 0.5;

  for (let s = 0; s < laneCount; s++) {
    const pts: Vector3[] = [];
    const lat = (s - mid) * lanePitch;

    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      curve.getPointAt(t, P);
      const offset = P.clone().addScaledVector(frames.normals[i], lat);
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

function buildCranialMotherboardLattice(isMobile: boolean): {
  ambientLinesGeo: BufferGeometry;
  ambientNodesGeo: BufferGeometry;
} {
  // 3 Concentric Elliptical/Octilinear Cranial Motherboard Strata inside the 2.6x brain enclosure:
  //   • Deck 0 (Y = -1.08): Ventral Motherboard Baseplane radiating from central CPU socket
  //   • Deck 1 (Y = +0.42): Mid-Lobe Mezzanine Ring (R >= 2.6, center clear for Contact CPU sightline)
  //   • Deck 2 (Y = +1.85): Dorsal Callosal Perimeter Bus Ring (R >= 2.9)
  const lineCoords: number[] = [];
  const lineProgress: number[] = [];
  const viaCoords: number[] = [];
  const viaPhases: number[] = [];

  const maxR = 6.2;
  const zStretch = 1.15;

  const pushSeg = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number
  ) => {
    lineCoords.push(ax, ay, az, bx, by, bz);
    const pA = Math.min(1, Math.hypot(ax, az / zStretch) / maxR);
    const pB = Math.min(1, Math.hypot(bx, bz / zStretch) / maxR);
    lineProgress.push(pA, pB);
  };

  const pushVia = (vx: number, vy: number, vz: number, seed: number) => {
    viaCoords.push(vx, vy, vz);
    viaPhases.push(seededRandom(seed));
  };

  const pushRing = (y: number, radius: number, sides: number, seedBase: number, addVias: boolean) => {
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2 + Math.PI / sides;
      const a1 = ((i + 1) / sides) * Math.PI * 2 + Math.PI / sides;
      const ax = Math.cos(a0) * radius;
      const az = Math.sin(a0) * radius * zStretch;
      const bx = Math.cos(a1) * radius;
      const bz = Math.sin(a1) * radius * zStretch;
      pushSeg(ax, y, az, bx, y, bz);
      if (addVias) {
        pushVia(ax, y, az, seedBase + i * 17);
      }
    }
  };

  // 1. Subtle Dark Motherboard Baseplane (Deck 0 only: Y = -1.08) + 2 Whisper-Faint Outer Contours
  const deck0Y = -1.08;
  const deck0Rings = [1.35, 2.55, 3.85, 5.15];
  for (let ri = 0; ri < deck0Rings.length; ri++) {
    pushRing(deck0Y, deck0Rings[ri], 16, 100 + ri * 31, ri % 2 === 0);
  }

  const radialSectors = 8;
  for (let s = 0; s < radialSectors; s++) {
    const a = (s / radialSectors) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const tangX = -sinA;
    const tangZ = cosA;

    const jog = s % 2 === 0 ? 0.24 : -0.24;
    const pts: [number, number][] = [
      [cosA * 1.05, sinA * 1.05 * zStretch],
      [cosA * 2.45, sinA * 2.45 * zStretch],
      [cosA * 2.85 + tangX * jog, (sinA * 2.85 + tangZ * jog) * zStretch],
      [cosA * 4.35 + tangX * jog, (sinA * 4.35 + tangZ * jog) * zStretch],
      [cosA * 5.25, sinA * 5.25 * zStretch],
    ];
    for (let p = 0; p < pts.length - 1; p++) {
      pushSeg(pts[p][0], deck0Y, pts[p][1], pts[p + 1][0], deck0Y, pts[p + 1][1]);
      if (!isMobile && p === 2) {
        pushVia(pts[p][0], deck0Y, pts[p][1], 400 + s * 19 + p * 7);
      }
    }
  }

  // Two whisper-faint cranial perimeter contour rings without vias
  pushRing(-0.25, 5.55, 24, 700, false);
  pushRing(0.95, 5.25, 24, 800, false);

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
  const axonWaypoints: Vector3[] = [new Vector3(0, 4.4, 1.8)];

  for (let i = 0; i < BRAIN_REGIONS.length; i++) {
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
    isMobile ? 210 : 300,
    0.028,
    14,
    false
  );
  const primaryInnerCoresGeo = buildParallelRibbonCoreBundle(
    primaryAxonCurve,
    5,
    0.0048,
    0.0034,
    isMobile ? 160 : 240,
    6
  );

  const waypointUs = axonWaypoints.map((pt) =>
    findClosestCurveU(primaryAxonCurve, pt)
  );
  const backboneSpanRanges: [number, number][] = [];
  for (let i = 0; i < waypointUs.length - 1; i++) {
    backboneSpanRanges.push([waypointUs[i], waypointUs[i + 1]]);
  }

  const stepRingGeo = buildMachinedStepRingGeo();
  const { ambientLinesGeo, ambientNodesGeo } = buildCranialMotherboardLattice(isMobile);

  // Outer Cranial Mezzanine Ring (Deck 1 perimeter: Y = +0.42, completely outside central reading column)
  const ringPts: Vector3[] = [];
  const ringSegs = 24;
  const rx = 4.65;
  const rz = 4.65 * 1.15;
  for (let i = 0; i < ringSegs; i++) {
    const a = (i / ringSegs) * Math.PI * 2;
    ringPts.push(new Vector3(Math.cos(a) * rx, 0.42, Math.sin(a) * rz));
  }
  const cranialMezzanineCurve = new CatmullRomCurve3(ringPts, true, "centripetal", 0.5);

  return {
    flightCamCurve,
    flightTargetCurve,
    primaryAxonCurve,
    primaryAxonTube,
    primaryInnerCoresGeo,
    backboneSpanRanges,
    cranialMezzanineCurve,
    stepRingGeo,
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

  const somaClearanceSq = 0.72 * 0.72;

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

  // 2. Outer Cranial Mezzanine Ring Solitons & Downbeat Couplers (Voice 2: "collateralA" / "collateralB")
  const ringSectors = 6;
  for (let sectorIdx = 0; sectorIdx < ringSectors; sectorIdx++) {
    const uStart = sectorIdx / ringSectors;
    const uEnd = (sectorIdx + 1) / ringSectors;
    const voiceTier: HardwareVoiceTier =
      sectorIdx % 2 === 0 ? "collateralA" : "collateralB";
    const stepsPerLink = preset.voices[voiceTier].stepsPerLink;
    const regionIdx = Math.min(BRAIN_REGIONS.length - 1, sectorIdx);
    const accentIndex = ACCENT_INDEX_MAP[BRAIN_REGIONS[regionIdx].accent];

    for (let k = 0; k < stepsPerLink; k++) {
      if (outPacketSlots.length < MAX_PACKET_SLOTS) {
        outPacketSlots.push({
          curve: network.cranialMezzanineCurve,
          uStart,
          uEnd,
          stepIndex: k,
          stepsPerLink,
          voiceTier,
          accentIndex,
          regionIndex: regionIdx,
        });
      }

      if (k !== 0 || ringCount >= MAX_STEP_RINGS) continue;
      network.cranialMezzanineCurve.getPointAt(uStart % 1, RING_POS);
      if (isNearAnyChipSoma(RING_POS, somaClearanceSq)) continue;

      network.cranialMezzanineCurve.getTangentAt(uStart % 1, RING_TAN).normalize();
      RING_QUAT.setFromUnitVectors(RING_UP, RING_TAN);
      RING_SCALE.set(0.95, 1.0, 0.95);
      RING_MAT.compose(RING_POS, RING_QUAT, RING_SCALE);
      RING_MAT.toArray(outRingMatrices, ringCount * 16);

      const metaBase = ringCount * 4;
      outRingMeta[metaBase] = 0;
      outRingMeta[metaBase + 1] = 1; // voiceId 1 = collateralA/B mezzanine voice
      outRingMeta[metaBase + 2] = 1;
      outRingMeta[metaBase + 3] = accentIndex;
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
  outTarget: Vector3,
  subFocusOffset: readonly [number, number, number] = [0, 0, 0],
  viewportWidth = aspect * 900,
  viewportHeight = 900
): void {
  const safeAspect = Math.max(0.28, aspect);
  const heroLayout = computeHeroStageLayout(viewportWidth, viewportHeight);
  const dist = HERO_REF_DIST * heroLayout.distScale;

  const heroMorphT = clampNum(continuousStop / 0.34, 0, 1);
  // World-space target remains centered horizontally; 2D frustum offset handles responsive placement cleanly
  const dorsalShiftX = 0;
  const pitchDeg = 18 + (48 - 18) * heroMorphT;
  const yawDeg = -10 * (1 - heroMorphT);
  const dorsalTargetY = (-0.18 + heroMorphT * 0.87) * BRAIN_MACRO_SCALE;
  const dorsalTargetZ = 0.12 * BRAIN_MACRO_SCALE * (1 - heroMorphT * 0.5);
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
        splineTarget.addScaledVector(TMP_RIGHT, 0.88 * readingBlend);
        splinePos.addScaledVector(TMP_RIGHT, 0.62 * readingBlend);
      } else if (framing === "split-left") {
        splineTarget.addScaledVector(TMP_RIGHT, -0.88 * readingBlend);
        splinePos.addScaledVector(TMP_RIGHT, -0.62 * readingBlend);
      } else if (framing === "crown-wide") {
        splineTarget.addScaledVector(TMP_UP, -0.28 * readingBlend);
        splinePos.addScaledVector(TMP_VIEW_DIR, -0.36 * readingBlend);
      } else if (framing === "terminal-dock") {
        splineTarget.addScaledVector(TMP_UP, -0.46 * readingBlend);
      }
    } else {
      splineTarget.addScaledVector(
        TMP_UP,
        (framing === "terminal-dock" ? -0.28 : -0.18) * readingBlend
      );
    }

    if (
      subFocusOffset[0] !== 0 ||
      subFocusOffset[1] !== 0 ||
      subFocusOffset[2] !== 0
    ) {
      splineTarget.x += subFocusOffset[0] * readingBlend;
      splineTarget.y += subFocusOffset[1] * readingBlend;
      splineTarget.z += subFocusOffset[2] * readingBlend;
      splinePos.x += subFocusOffset[0] * 0.45 * readingBlend;
      splinePos.y += subFocusOffset[1] * 0.45 * readingBlend;
      splinePos.z += subFocusOffset[2] * 0.45 * readingBlend;
    }
  }

  const diveBlend = smoothstepNum(0.22, 0.62, continuousStop);
  outCamPos.set(dorsalPosX, dorsalPosY, dorsalPosZ).lerp(splinePos, diveBlend);
  outTarget.set(dorsalShiftX, dorsalTargetY, dorsalTargetZ).lerp(splineTarget, diveBlend);
}
