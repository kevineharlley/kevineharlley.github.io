// Stop 01 (About): Co-Packaged Optical Crossbar & Silicon-Photonics Router

import { OctahedronGeometry } from "three";
import {
  createBgaBallPerimeter,
  createChamferedPackage,
  createCoplanarSiliconBridges,
  createCylindricalPart,
  createEdgeBusManifold,
  createLocalSynapticHalo,
  createPrecisionTorus,
  createSmdCapacitorRing,
  createVentralDockCollar,
  mergePartsWithUV,
  type BuiltStopNeuronData,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Nested Jewel Soma: Inset Silicon-Photonics Core + Outer Diamond-Beveled Crystal Canopy
  const innerCrystal = new OctahedronGeometry(0.165, 0);
  innerCrystal.scale(1.15, 0.68, 1.15);
  innerCrystal.translate(0, 0.136, 0);

  const somaCoreGeo = mergePartsWithUV([
    createChamferedPackage({
      width: 1.08,
      depth: 1.08,
      height: 0.036,
      sides: 8,
      bevelSize: 0.01,
      bevelThickness: 0.008,
      ty: -0.04,
    }),
    createChamferedPackage({
      width: 0.54,
      depth: 0.54,
      height: 0.034,
      cornerChamfer: 0.075,
      pin1Chamfer: 0.032,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      ty: 0.016,
      ry: Math.PI / 4,
    }),
    createPrecisionTorus(0.29, 0.012, 0, 0.056, 0),
    createPrecisionTorus(0.19, 0.009, 0, 0.072, 0),
    innerCrystal,
  ]);

  const outerCrystal = new OctahedronGeometry(0.215, 0);
  outerCrystal.scale(1.2, 0.76, 1.2);
  outerCrystal.translate(0, 0.14, 0);

  const somaShellGeo = mergePartsWithUV([
    createChamferedPackage({
      width: 1.16,
      depth: 1.16,
      height: 0.068,
      sides: 8,
      bevelSize: 0.02,
      bevelThickness: 0.016,
      ty: -0.036,
    }),
    createChamferedPackage({
      width: 0.62,
      depth: 0.62,
      height: 0.078,
      cornerChamfer: 0.09,
      pin1Chamfer: 0.04,
      bevelSize: 0.018,
      bevelThickness: 0.016,
      ty: 0.032,
      ry: Math.PI / 4,
    }),
    outerCrystal,
  ]);

  // 2. Optics: 4 Cardinal Silicon-Photonics Couplers (Nested Core + Crystal Prism Housings)
  const memCoreParts = [
    createChamferedPackage({ width: 0.12, depth: 0.23, height: 0.056, tx: 0.44, ty: 0.028, tz: 0 }),
    createChamferedPackage({ width: 0.12, depth: 0.23, height: 0.056, tx: -0.44, ty: 0.028, tz: 0 }),
    createChamferedPackage({ width: 0.23, depth: 0.12, height: 0.056, tx: 0, ty: 0.028, tz: 0.44 }),
    createChamferedPackage({ width: 0.23, depth: 0.12, height: 0.056, tx: 0, ty: 0.028, tz: -0.44 }),
  ];

  for (const sign of [-1, 1] as const) {
    for (const off of [-0.065, 0.065] as const) {
      memCoreParts.push(
        createCylindricalPart(0.021, 0.023, 0.08, 16, sign * 0.54, 0.03, off, 0, Math.PI / 2),
        createCylindricalPart(0.021, 0.023, 0.08, 16, off, 0.03, sign * 0.54, Math.PI / 2, 0)
      );
    }
  }
  const memoryCoreGeo = mergePartsWithUV(memCoreParts);

  const memoryShellGeo = mergePartsWithUV([
    createChamferedPackage({
      width: 0.165,
      depth: 0.285,
      height: 0.088,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      tx: 0.44,
      ty: 0.03,
      tz: 0,
    }),
    createChamferedPackage({
      width: 0.165,
      depth: 0.285,
      height: 0.088,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      tx: -0.44,
      ty: 0.03,
      tz: 0,
    }),
    createChamferedPackage({
      width: 0.285,
      depth: 0.165,
      height: 0.088,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      tx: 0,
      ty: 0.03,
      tz: 0.44,
    }),
    createChamferedPackage({
      width: 0.285,
      depth: 0.165,
      height: 0.088,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      tx: 0,
      ty: 0.03,
      tz: -0.44,
    }),
  ]);

  // 3. Cardinal N/S/E/W Edge Bus Manifolds + Coplanar Crossbar Bridges + Ventral Dock Collar
  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks: [
      { angle: 0, traceStartR: 0.36, couplerEdgeR: 0.57, landingR: 1.02, lanes: 4 },
      { angle: Math.PI / 2, traceStartR: 0.36, couplerEdgeR: 0.57, landingR: 1.02, lanes: 4 },
      { angle: Math.PI, traceStartR: 0.36, couplerEdgeR: 0.57, landingR: 1.02, lanes: 4 },
      { angle: -Math.PI / 2, traceStartR: 0.36, couplerEdgeR: 0.57, landingR: 1.02, lanes: 4 },
    ],
    baseY: -0.026,
    dropY: 0.085,
    landingRingSides: 8,
  });

  const coplanarBridges = createCoplanarSiliconBridges([
    { x: -0.27, z: 0, width: 0.17, depth: 0.048, y: 0.012 },
    { x: 0.27, z: 0, width: 0.17, depth: 0.048, y: 0.012 },
    { x: 0, z: -0.27, width: 0.048, depth: 0.17, y: 0.012 },
    { x: 0, z: 0.27, width: 0.048, depth: 0.17, y: 0.012 },
  ]);

  const dendriteBusGeo = mergePartsWithUV([
    busGeo,
    ...coplanarBridges,
    createVentralDockCollar({ substrateBottomY: -0.068 }),
  ]);

  const smdMatrices = createSmdCapacitorRing(0.36, 0.36, -0.004, 5, 5, 2);
  const bgaMatrices = createBgaBallPerimeter(0.46, 0.46, -0.078, 9, 9);
  const haloPointsGeo = createLocalSynapticHalo(110, 0.52, 1.32, 101);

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
  };
}
