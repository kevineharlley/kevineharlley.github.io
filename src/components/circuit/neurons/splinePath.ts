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
import {
  buildTaperedTube,
  createChamferedPackage,
  createSkivedFinArray,
  mergePartsWithUV,
  remapUvBand,
} from "./neuronParts";

export const MAX_STEP_RINGS = 44;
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

export interface CorridorRelayAssemblies {
  relayCoreGeo: BufferGeometry;
  relayShellGeo: BufferGeometry;
  relayBusGeo: BufferGeometry;
  relayRibbonGeo: BufferGeometry;
  relaySmdMatrices: Matrix4[];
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
  corridorRelays: CorridorRelayAssemblies;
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

function motherboardSlopeY(z: number): number {
  return -1.35 - 0.22 * z;
}

function buildStructuredBackplaneLattice(isMobile: boolean): {
  ambientLinesGeo: BufferGeometry;
  ambientNodesGeo: BufferGeometry;
} {
  // Sloped 3-stratum computer motherboard & flanking Port/Starboard mezzanine trace walls
  // tracking y(z) = -1.35 - 0.22 * z across z ∈ [-2.6, +21.4]
  const zMin = -2.6;
  const zMax = 21.4;
  const zSpan = zMax - zMin;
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
    bz: number
  ) => {
    lineCoords.push(ax, ay, az, bx, by, bz);
    lineProgress.push((az - zMin) / zSpan, (bz - zMin) / zSpan);
  };

  const pushVia = (vx: number, vy: number, vz: number, seed: number) => {
    viaCoords.push(vx, vy, vz);
    viaPhases.push(seededRandom(seed));
  };

  const pushSlopedPolyline = (
    ptsXZ: readonly [number, number][],
    yOffset: number,
    seedBase: number,
    withVias = true
  ) => {
    for (let i = 0; i < ptsXZ.length - 1; i++) {
      const [ax, az] = ptsXZ[i];
      const [bx, bz] = ptsXZ[i + 1];
      pushSeg(
        ax,
        motherboardSlopeY(az) + yOffset,
        az,
        bx,
        motherboardSlopeY(bz) + yOffset,
        bz
      );
      if (withVias && i > 0) {
        pushVia(ax, motherboardSlopeY(az) + yOffset, az, seedBase + i * 13);
      }
    }
  };

  // 1. Ventral Motherboard Bus Deck (y(z) - 0.72) — longitudinal 45°-octilinear highways
  const deckYOff = -0.72;
  const deckLanes = isMobile ? 3 : 5;
  for (const side of [-1, 1] as const) {
    for (let li = 0; li < deckLanes; li++) {
      const baseX = side * (0.72 + li * 0.46);
      const jog = side * 0.24;
      const z1 = 1.1 + li * 0.45;
      const z2 = 6.4 + li * 0.52;
      const z3 = 12.6 + li * 0.48;
      const z4 = 17.8 + li * 0.35;

      const diffs = isMobile ? [0] : [-0.028, 0.028];
      for (let d = 0; d < diffs.length; d++) {
        const off = diffs[d];
        pushSlopedPolyline(
          [
            [baseX + off, zMin],
            [baseX + off, z1],
            [baseX + jog + off, z1 + 0.24],
            [baseX + jog + off, z2],
            [baseX + off, z2 + 0.24],
            [baseX + off, z3],
            [baseX + jog + off, z3 + 0.24],
            [baseX + jog + off, z4],
            [baseX + off, z4 + 0.24],
            [baseX + off, zMax],
          ],
          deckYOff,
          (side + 2) * 101 + li * 29,
          d === 0
        );
      }
    }
  }

  // Transverse motherboard crossbar buses at inter-stop corridor seams
  const seamZs = [-1.8, 1.35, 4.95, 8.95, 13.1, 17.2, 20.6];
  for (let si = 0; si < seamZs.length; si++) {
    const sz = seamZs[si];
    const yDeck = motherboardSlopeY(sz) + deckYOff;
    for (const offZ of isMobile ? [0] : [-0.04, 0.04]) {
      pushSeg(-3.2, yDeck, sz + offZ, 3.2, yDeck, sz + offZ);
    }
    pushVia(-3.2, yDeck, sz, 700 + si * 11);
    pushVia(3.2, yDeck, sz, 750 + si * 11);
  }

  // 2. Stepped Port (-X) & Starboard (+X) Mezzanine Trace Walls (|x| ∈ [3.20, 5.10])
  const wallTiers: readonly { yOff: number; xBase: number }[] = isMobile
    ? [
        { yOff: -0.35, xBase: 3.38 },
        { yOff: 0.35, xBase: 4.18 },
        { yOff: 1.05, xBase: 4.92 },
      ]
    : [
        { yOff: -0.35, xBase: 3.32 },
        { yOff: 0.35, xBase: 4.12 },
        { yOff: 1.05, xBase: 4.94 },
      ];

  for (const side of [-1, 1] as const) {
    for (let ti = 0; ti < wallTiers.length; ti++) {
      const tier = wallTiers[ti];
      const tracks = isMobile ? 2 : 3;
      for (let tr = 0; tr < tracks; tr++) {
        const tx = side * (tier.xBase + (tr - 1) * 0.14);
        const shift = side * 0.16;
        const zb1 = 2.4 + ti * 0.8 + tr * 0.35;
        const zb2 = 9.8 + ti * 0.7 + tr * 0.4;
        const zb3 = 16.4 + ti * 0.5 + tr * 0.3;

        pushSlopedPolyline(
          [
            [tx, zMin],
            [tx, zb1],
            [tx + shift, zb1 + 0.18],
            [tx + shift, zb2],
            [tx, zb2 + 0.18],
            [tx, zb3],
            [tx + shift, zb3 + 0.18],
            [tx + shift, zMax],
          ],
          tier.yOff,
          (side + 3) * 211 + ti * 43 + tr * 17,
          tr === 0
        );
      }
    }

    // 45° Cross-tier Mezzanine Risers connecting Deck -> Tier 0 -> Tier 1 -> Tier 2
    const riserZs = isMobile ? [0.6, 6.8, 13.0, 19.2] : [-0.8, 2.8, 6.4, 10.2, 14.0, 17.8, 20.4];
    for (let ri = 0; ri < riserZs.length; ri++) {
      const rz = riserZs[ri];
      const nodes: [number, number][] = [
        [side * 2.9, deckYOff],
        [side * wallTiers[0].xBase, wallTiers[0].yOff],
        [side * wallTiers[1].xBase, wallTiers[1].yOff],
        [side * wallTiers[2].xBase, wallTiers[2].yOff],
      ];
      for (let k = 0; k < nodes.length - 1; k++) {
        const [x0, yOff0] = nodes[k];
        const [x1, yOff1] = nodes[k + 1];
        const zA = rz + k * 0.32;
        const zB = rz + (k + 1) * 0.32;
        pushSeg(
          x0,
          motherboardSlopeY(zA) + yOff0,
          zA,
          x1,
          motherboardSlopeY(zB) + yOff1,
          zB
        );
        pushVia(x1, motherboardSlopeY(zB) + yOff1, zB, (side + 5) * 313 + ri * 19 + k * 5);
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

export function buildCorridorRelayAssemblies(
  isMobile: boolean
): CorridorRelayAssemblies {
  const coreParts: BufferGeometry[] = [];
  const shellParts: BufferGeometry[] = [];
  const busParts: BufferGeometry[] = [];
  const ribbonParts: BufferGeometry[] = [];
  const relaySmdMatrices: Matrix4[] = [];

  // 5 mid-corridor silicon bus-repeater / VRM / clock-distribution sub-assemblies
  // positioned along the 5 inter-stop <SynapticTransit /> midpoints above the sloped motherboard
  const relaySpots: readonly { x: number; z: number; ry: number }[] = [
    { x: 0.72, z: 1.35, ry: 0.42 },
    { x: 0.05, z: 4.95, ry: -0.58 },
    { x: -1.42, z: 8.95, ry: -0.12 },
    { x: -0.18, z: 13.1, ry: 0.62 },
    { x: 0.85, z: 17.2, ry: -0.44 },
  ];

  const smdOffsets: readonly [number, number][] = [
    [-0.24, -0.12],
    [-0.12, -0.12],
    [0.12, -0.12],
    [0.24, -0.12],
    [-0.24, 0.12],
    [-0.12, 0.12],
    [0.12, 0.12],
    [0.24, 0.12],
  ];

  for (let i = 0; i < relaySpots.length; i++) {
    const spot = relaySpots[i];
    const ry = motherboardSlopeY(spot.z) - 0.52;
    const cosR = Math.cos(spot.ry);
    const sinR = Math.sin(spot.ry);

    // Base VRM/repeater carrier + central clock-distribution silicon core
    coreParts.push(
      createChamferedPackage({
        width: 0.76,
        depth: 0.44,
        height: 0.032,
        cornerChamfer: 0.04,
        bevelSize: 0.008,
        bevelThickness: 0.007,
        tx: spot.x,
        ty: ry,
        tz: spot.z,
        ry: spot.ry,
      }),
      createChamferedPackage({
        width: 0.4,
        depth: 0.22,
        height: 0.042,
        cornerChamfer: 0.02,
        bevelSize: 0.006,
        bevelThickness: 0.006,
        tx: spot.x,
        ty: ry + 0.028,
        tz: spot.z,
        ry: spot.ry,
      }),
      ...createSkivedFinArray({
        width: 0.12,
        height: 0.062,
        depth: 0.28,
        finCount: isMobile ? 5 : 7,
        tx: spot.x - cosR * 0.28,
        ty: ry + 0.032,
        tz: spot.z + sinR * 0.28,
        ry: spot.ry,
      }),
      ...createSkivedFinArray({
        width: 0.12,
        height: 0.062,
        depth: 0.28,
        finCount: isMobile ? 5 : 7,
        tx: spot.x + cosR * 0.28,
        ty: ry + 0.032,
        tz: spot.z - sinR * 0.28,
        ry: spot.ry,
      })
    );

    // Translucent beveled crystal prism hood
    shellParts.push(
      createChamferedPackage({
        width: 0.48,
        depth: 0.29,
        height: 0.068,
        cornerChamfer: 0.028,
        bevelSize: 0.013,
        bevelThickness: 0.011,
        tx: spot.x,
        ty: ry + 0.034,
        tz: spot.z,
        ry: spot.ry,
      })
    );

    // SMD decoupling capacitors mounted cleanly along relay front/rear rims
    for (const [lx, lz] of smdOffsets) {
      const wx = spot.x + lx * cosR + lz * sinR;
      const wz = spot.z - lx * sinR + lz * cosR;
      relaySmdMatrices.push(
        new Matrix4().makeRotationY(spot.ry).setPosition(wx, ry + 0.022, wz)
      );
    }

    // 45° gold PCB trace bars + flush CPO couplers + wing crystal ribbons feeding Port/Starboard walls
    for (const side of [-1, 1] as const) {
      const couplerX = spot.x + side * cosR * 0.39;
      const couplerZ = spot.z - side * sinR * 0.39;
      busParts.push(
        remapUvBand(
          createChamferedPackage({
            width: 0.052,
            depth: 0.14,
            height: 0.022,
            cornerChamfer: 0.006,
            bevelSize: 0.003,
            bevelThickness: 0.003,
            tx: couplerX,
            ty: ry + 0.02,
            tz: couplerZ,
            ry: spot.ry,
          }),
          0.35,
          0.46,
          true
        )
      );

      const wallX = side * 3.32;
      const wallY = motherboardSlopeY(spot.z) - 0.35;
      const lanes = isMobile ? 2 : 3;
      const laneMid = (lanes - 1) * 0.5;

      for (let l = 0; l < lanes; l++) {
        const zOff = (l - laneMid) * 0.032;
        const tStart = new Vector3(
          spot.x + side * cosR * 0.2,
          ry + 0.018,
          spot.z - side * sinR * 0.2 + zOff * 0.7
        );
        const tEnd = new Vector3(
          couplerX,
          ry + 0.018,
          couplerZ + zOff
        );
        const traceCurve = new CatmullRomCurve3(
          [tStart, tStart.clone().lerp(tEnd, 0.5), tEnd],
          false,
          "catmullrom",
          0.06
        );
        busParts.push(
          buildTaperedTube(traceCurve, 8, 5, 0.0036, 0.0034, 0, 1, 0.08, 0.22)
        );

        const p0 = new Vector3(
          couplerX + side * cosR * 0.026,
          ry + 0.02,
          couplerZ - side * sinR * 0.026 + zOff
        );
        const p1 = new Vector3(
          p0.x + side * 0.45,
          ry + 0.02,
          p0.z
        );
        const p2 = new Vector3(
          (p0.x + wallX) * 0.55,
          (ry + wallY) * 0.5,
          spot.z + zOff * 1.4
        );
        const p3 = new Vector3(wallX, wallY, spot.z + zOff * 1.4);

        const wingCurve = new CatmullRomCurve3(
          [p0, p1, p2, p3],
          false,
          "centripetal",
          0.5
        );
        busParts.push(
          buildTaperedTube(wingCurve, 18, 5, 0.0024, 0.0016, 0, 1, 0.58, 0.96)
        );
        ribbonParts.push(
          buildTaperedTube(wingCurve, 18, 7, 0.0062, 0.0038, 0, 1, 0.58, 0.96)
        );
      }
    }
  }

  return {
    relayCoreGeo: mergePartsWithUV(coreParts),
    relayShellGeo: mergePartsWithUV(shellParts),
    relayBusGeo: mergePartsWithUV(busParts),
    relayRibbonGeo: mergePartsWithUV(ribbonParts),
    relaySmdMatrices,
  };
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
    isMobile ? 190 : 280,
    0.018,
    14,
    false
  );
  const primaryInnerCoresGeo = buildOffsetCoreBundle(
    primaryAxonCurve,
    3,
    0.0072,
    0.0034,
    isMobile ? 150 : 220,
    6
  );

  const waypointUs = axonWaypoints.map((pt) =>
    findClosestCurveU(primaryAxonCurve, pt)
  );
  const backboneSpanRanges: [number, number][] = [];
  for (let i = 0; i < waypointUs.length - 1; i++) {
    backboneSpanRanges.push([waypointUs[i], waypointUs[i + 1]]);
  }

  // 2 Non-Crossing Bilateral Express Trunks sweeping cleanly along |x| ~ 2.9–3.2:
  //   • West (-X, collateralA): Stop 0 -> 2 -> 3 -> 5
  //   • East (+X, collateralB): Stop 0 -> 1 -> 4 -> 5
  const expressDefs: {
    id: string;
    stopIndices: number[];
    offsetX: number;
    controlPoints: Vector3[];
    voiceTier: "collateralA" | "collateralB";
  }[] = [
    {
      id: "west-express",
      stopIndices: [0, 2, 3, 5],
      offsetX: -0.12,
      controlPoints: [
        getVentralDockPoint(0, -0.12, -0.14, 0),
        new Vector3(-2.95, motherboardSlopeY(3.1) - 0.14, 3.1),
        getVentralDockPoint(2, -0.12, -0.14, 0),
        new Vector3(-3.15, motherboardSlopeY(8.95) - 0.14, 8.95),
        getVentralDockPoint(3, -0.12, -0.14, 0),
        new Vector3(-2.98, motherboardSlopeY(15.1) - 0.14, 15.1),
        getVentralDockPoint(5, -0.12, -0.14, 0),
      ],
      voiceTier: "collateralA",
    },
    {
      id: "east-express",
      stopIndices: [0, 1, 4, 5],
      offsetX: 0.12,
      controlPoints: [
        getVentralDockPoint(0, 0.12, -0.14, 0),
        getVentralDockPoint(1, 0.12, -0.14, 0),
        new Vector3(3.05, motherboardSlopeY(6.8) - 0.14, 6.8),
        new Vector3(3.15, motherboardSlopeY(11.1) - 0.14, 11.1),
        getVentralDockPoint(4, 0.12, -0.14, 0),
        getVentralDockPoint(5, 0.12, -0.14, 0),
      ],
      voiceTier: "collateralB",
    },
  ];

  const collateralAxons: CollateralAxonSpec[] = expressDefs.map((def) => {
    const curve = new CatmullRomCurve3(
      def.controlPoints,
      false,
      "centripetal",
      0.5
    );
    const tubeGeo = new TubeGeometry(curve, isMobile ? 120 : 180, 0.011, 10, false);
    const innerCoreGeo = buildOffsetCoreBundle(
      curve,
      2,
      0.0038,
      0.0024,
      isMobile ? 96 : 144,
      6
    );

    const dockUs = def.stopIndices.map((idx) =>
      findClosestCurveU(curve, getVentralDockPoint(idx, def.offsetX, -0.14, 0))
    );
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
  const corridorRelays = buildCorridorRelayAssemblies(isMobile);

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
    corridorRelays,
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
  outTarget: Vector3,
  subFocusOffset: readonly [number, number, number] = [0, 0, 0]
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
