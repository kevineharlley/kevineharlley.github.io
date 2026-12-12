// ── Lightweight 9-Stop Flight Spline & Optical Axon Highway ────────────────
// Loaded immediately by ChipScene & SiliconNeuronNetwork (< 4 KB).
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
import type { SectionFramingMode } from "@/data/types";
import { seededRandom } from "../brainContours";
import { ACCENT_INDEX_MAP } from "../types";

export interface FlightCurvesSpec {
  flightCamCurve: CatmullRomCurve3;
  flightTargetCurve: CatmullRomCurve3;
}

export interface CollateralAxonSpec {
  id: string;
  tubeGeo: BufferGeometry;
  curve: CatmullRomCurve3;
}

export interface BrainAxonNetworkSpec {
  flightCamCurve: CatmullRomCurve3;
  flightTargetCurve: CatmullRomCurve3;
  primaryAxonCurve: CatmullRomCurve3;
  primaryAxonTube: BufferGeometry;
  collateralAxons: CollateralAxonSpec[];
  myelinGeo: BufferGeometry;
  myelinTransforms: Matrix4[];
  beaconMatrices: Matrix4[];
  packetPaths: {
    curve: CatmullRomCurve3;
    accentIndex: number;
    regionIndex: number;
    phase: number;
    speed: number;
    dir: number;
  }[];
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
  const primaryAxonTube = new TubeGeometry(primaryAxonCurve, 180, 0.02, 8, false);

  const collateralDefs: [string, Vector3[]][] = [
    [
      "stop1-stop3",
      [
        new Vector3(...BRAIN_REGIONS[0].anchor3D),
        new Vector3(-0.65, -0.65, 0.2),
        new Vector3(...BRAIN_REGIONS[2].anchor3D),
      ],
    ],
    [
      "stop2-stop4",
      [
        new Vector3(...BRAIN_REGIONS[1].anchor3D),
        new Vector3(-0.4, -0.82, -1.0),
        new Vector3(...BRAIN_REGIONS[3].anchor3D),
      ],
    ],
    [
      "stop1-stop5",
      [
        new Vector3(...BRAIN_REGIONS[0].anchor3D),
        new Vector3(0.75, -0.85, 1.3),
        new Vector3(...BRAIN_REGIONS[4].anchor3D),
      ],
    ],
    [
      "stop4-stop6",
      [
        new Vector3(...BRAIN_REGIONS[3].anchor3D),
        new Vector3(-1.85, -1.45, 0.9),
        new Vector3(...BRAIN_REGIONS[5].anchor3D),
      ],
    ],
    [
      "stop5-stop7",
      [
        new Vector3(...BRAIN_REGIONS[4].anchor3D),
        new Vector3(1.15, -1.55, 3.35),
        new Vector3(...BRAIN_REGIONS[6].anchor3D),
      ],
    ],
    [
      "stop6-stop8",
      [
        new Vector3(...BRAIN_REGIONS[5].anchor3D),
        new Vector3(-0.45, -1.95, 3.1),
        new Vector3(...BRAIN_REGIONS[7].anchor3D),
      ],
    ],
  ];

  const collateralAxons: CollateralAxonSpec[] = collateralDefs.map(([id, pts]) => {
    const curve = new CatmullRomCurve3(pts, false, "centripetal", 0.5);
    const tubeGeo = new TubeGeometry(curve, 52, 0.013, 6, false);
    return { id, curve, tubeGeo };
  });

  // Segmented translucent Myelin Sheaths along primary axon
  const myelinGeo = new CylinderGeometry(0.052, 0.052, 0.13, 12, 1, true);
  const myelinTransforms: Matrix4[] = [];
  const sheathCount = isMobile ? 26 : 46;
  const upVec = new Vector3(0, 1, 0);
  const quat = new Quaternion();
  const scaleOne = new Vector3(1, 1, 1);

  for (let i = 1; i < sheathCount; i++) {
    const u = i / sheathCount;
    const pos = primaryAxonCurve.getPointAt(u);
    const tangent = primaryAxonCurve.getTangentAt(u).normalize();
    let nearSoma = false;
    for (const region of BRAIN_REGIONS) {
      if (
        pos.distanceToSquared(
          new Vector3(region.anchor3D[0], region.anchor3D[1], region.anchor3D[2])
        ) < 0.42
      ) {
        nearSoma = true;
        break;
      }
    }
    if (nearSoma) continue;
    quat.setFromUnitVectors(upVec, tangent);
    myelinTransforms.push(new Matrix4().compose(pos, quat, scaleOne));
  }

  const packetCount = isMobile ? 68 : 148;
  const allCurves = [primaryAxonCurve, ...collateralAxons.map((c) => c.curve)];
  const packetPaths = Array.from({ length: packetCount }, (_, i) => {
    const curve =
      i < packetCount * 0.55
        ? primaryAxonCurve
        : allCurves[1 + (i % collateralAxons.length)];
    const regionIdx = i % BRAIN_REGIONS.length;
    return {
      curve,
      accentIndex: ACCENT_INDEX_MAP[BRAIN_REGIONS[regionIdx].accent],
      regionIndex: regionIdx,
      phase: seededRandom(i * 19.7 + 3.1),
      speed: 0.055 + seededRandom(i * 41.3 + 7.9) * 0.095,
      dir: i % 6 === 0 ? -1 : 1,
    };
  });

  // Ambient sub-cortical constellation
  const ambientCount = isMobile ? 64 : 160;
  const nodePositions = new Float32Array(ambientCount * 3);
  const nodePts: Vector3[] = [];

  for (let i = 0; i < ambientCount; i++) {
    const angle = seededRandom(i * 13.7 + 1.2) * Math.PI * 2;
    const r = 0.75 + seededRandom(i * 29.1 + 5.4) * 3.1;
    const x = Math.cos(angle) * r * 0.92;
    const z = Math.sin(angle) * r * 1.18 + 0.35;
    const y = -0.45 - seededRandom(i * 53.9 + 8.7) * 2.15;
    nodePositions[i * 3] = x;
    nodePositions[i * 3 + 1] = y;
    nodePositions[i * 3 + 2] = z;
    nodePts.push(new Vector3(x, y, z));
  }

  const ambientNodesGeo = new BufferGeometry();
  ambientNodesGeo.setAttribute(
    "position",
    new Float32BufferAttribute(nodePositions, 3)
  );

  const lineCoords: number[] = [];
  for (let i = 0; i < nodePts.length; i++) {
    const a = nodePts[i];
    let connected = 0;
    for (let j = i + 1; j < nodePts.length && connected < 2; j++) {
      const b = nodePts[j];
      if (a.distanceToSquared(b) < 1.35) {
        lineCoords.push(a.x, a.y, a.z, b.x, b.y, b.z);
        connected++;
      }
    }
  }
  const ambientLinesGeo = new BufferGeometry();
  ambientLinesGeo.setAttribute(
    "position",
    new Float32BufferAttribute(new Float32Array(lineCoords), 3)
  );

  return {
    flightCamCurve,
    flightTargetCurve,
    primaryAxonCurve,
    primaryAxonTube,
    collateralAxons,
    myelinGeo,
    myelinTransforms,
    beaconMatrices,
    packetPaths,
    ambientNodesGeo,
    ambientLinesGeo,
  };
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
  const dist = 14.0 * Math.max(1, 1.22 / safeAspect);

  const heroMorphT = clampNum(continuousStop / 0.34, 0, 1);
  const pitchDeg = 56 - (56 - 40) * heroMorphT;
  const portraitShift = safeAspect < 0.85 ? 0.55 : 0.0;
  const dorsalTargetY = -0.15 + heroMorphT * 0.65 + portraitShift;
  const dorsalTargetZ = 0.22 * (1 - heroMorphT * 0.5);
  const pitchRad = (pitchDeg * Math.PI) / 180;

  const dorsalPosX = 0;
  const dorsalPosY = dorsalTargetY + dist * Math.sin(pitchRad);
  const dorsalPosZ = dorsalTargetZ + dist * Math.cos(pitchRad);

  if (continuousStop <= 0.22) {
    outCamPos.set(dorsalPosX, dorsalPosY, dorsalPosZ);
    outTarget.set(0, dorsalTargetY, dorsalTargetZ);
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
  outTarget.set(0, dorsalTargetY, dorsalTargetZ).lerp(splineTarget, diveBlend);
}
