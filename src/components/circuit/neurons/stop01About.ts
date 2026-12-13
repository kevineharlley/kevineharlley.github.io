// Stop 01 (About): Co-Packaged Optical Crossbar & Silicon-Photonics Triad (4 Sub-Modules)

import { OctahedronGeometry } from "three";
import {
  createBgaBallPerimeter,
  createChamferedPackage,
  createCoplanarSiliconBridges,
  createEdgeBusManifold,
  createLocalSynapticHalo,
  createPrecisionTorus,
  createSmdCapacitorRing,
  createVentralDockCollar,
  mergePartsWithUV,
  tagSubPart,
  type BuiltStopNeuronData,
  type CoplanarBridgeSpec,
  type EdgeBusBankSpec,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // Base low-profile carrier (untagged base -1, compact without substrate-wide glass dome)
  const somaCoreParts = [
    createChamferedPackage({
      width: 1.06,
      depth: 1.06,
      height: 0.036,
      sides: 8,
      bevelSize: 0.01,
      bevelThickness: 0.008,
      ty: -0.04,
    }),
  ];
  const somaShellParts = [];

  // Sub-Module 0: Center Crossbar Hub
  const innerCrystal = new OctahedronGeometry(0.145, 0);
  innerCrystal.scale(1.12, 0.56, 1.12);
  innerCrystal.translate(0, 0.095, 0);
  somaCoreParts.push(
    tagSubPart(
      createChamferedPackage({
        width: 0.38,
        depth: 0.38,
        height: 0.034,
        cornerChamfer: 0.06,
        pin1Chamfer: 0.025,
        bevelSize: 0.007,
        bevelThickness: 0.007,
        ty: 0.014,
        ry: Math.PI / 4,
      }),
      0
    ),
    tagSubPart(createPrecisionTorus(0.24, 0.01, 0, 0.044, 0), 0),
    tagSubPart(innerCrystal, 0)
  );

  const outerCrystal = new OctahedronGeometry(0.185, 0);
  outerCrystal.scale(1.16, 0.6, 1.16);
  outerCrystal.translate(0, 0.1, 0);
  somaShellParts.push(
    tagSubPart(
      createChamferedPackage({
        width: 0.44,
        depth: 0.44,
        height: 0.068,
        cornerChamfer: 0.072,
        pin1Chamfer: 0.032,
        bevelSize: 0.014,
        bevelThickness: 0.012,
        ty: 0.026,
        ry: Math.PI / 4,
      }),
      0
    ),
    tagSubPart(outerCrystal, 0)
  );

  // Sub-Modules 1..3: 3 Triad Photonic Mode Pods at 0° (-Z North), 120° (SE), 240° (SW)
  const memCoreParts = [];
  const memShellParts = [];
  const bridges: CoplanarBridgeSpec[] = [];
  const triadBanks: EdgeBusBankSpec[] = [
    { angle: 0, traceStartR: 0.28, couplerEdgeR: 0.5, lanes: 4, subPartId: 0 },
  ];
  const subModuleCenters: [number, number, number][] = [[0, 0.04, 0]];

  const triadAngles = [Math.PI, Math.PI / 3, -Math.PI / 3] as const;
  for (let i = 0; i < triadAngles.length; i++) {
    const subId = i + 1;
    const a = triadAngles[i];
    const rPod = 0.41;
    const px = Math.sin(a) * rPod;
    const pz = Math.cos(a) * rPod;
    subModuleCenters.push([Number(px.toFixed(3)), 0.02, Number(pz.toFixed(3))]);

    memCoreParts.push(
      tagSubPart(
        createChamferedPackage({
          width: 0.22,
          depth: 0.15,
          height: 0.046,
          cornerChamfer: 0.018,
          bevelSize: 0.006,
          bevelThickness: 0.006,
          tx: px,
          ty: 0.024,
          tz: pz,
          ry: a,
        }),
        subId
      )
    );

    memShellParts.push(
      tagSubPart(
        createChamferedPackage({
          width: 0.265,
          depth: 0.19,
          height: 0.072,
          cornerChamfer: 0.024,
          bevelSize: 0.012,
          bevelThickness: 0.01,
          tx: px,
          ty: 0.028,
          tz: pz,
          ry: a,
        }),
        subId
      )
    );

    bridges.push({
      x: Math.sin(a) * 0.27,
      z: Math.cos(a) * 0.27,
      width: 0.052,
      depth: 0.12,
      y: 0.014,
      ry: a,
      subPartId: subId,
    });

    triadBanks.push({
      angle: a,
      traceStartR: 0.40,
      couplerEdgeR: 0.5,
      lanes: 4,
      subPartId: subId,
    });
  }

  const somaCoreGeo = mergePartsWithUV(somaCoreParts);
  const somaShellGeo = mergePartsWithUV(somaShellParts);
  const memoryCoreGeo = mergePartsWithUV(memCoreParts);
  const memoryShellGeo = mergePartsWithUV(memShellParts);

  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks: triadBanks,
    baseY: -0.026,
  });

  const dendriteBusGeo = mergePartsWithUV([
    busGeo,
    ...createCoplanarSiliconBridges(bridges),
    createVentralDockCollar({ substrateBottomY: -0.064 }),
  ]);

  const smdMatrices = createSmdCapacitorRing(0.37, 0.37, -0.004, 5, 5, 2);
  const bgaMatrices = createBgaBallPerimeter(0.46, 0.46, -0.074, 9, 9);
  const haloPointsGeo = createLocalSynapticHalo(26, 0.44, 0.72, 101);

  return {
    textureFamily: "photonic-switch",
    somaCoreGeo,
    somaShellGeo,
    memoryCoreGeo,
    memoryShellGeo,
    dendriteBusGeo,
    dendriteRibbonGeo: ribbonGeo,
    smdMatrices,
    bgaMatrices,
    haloPointsGeo,
    subModuleCenters,
  };
}
