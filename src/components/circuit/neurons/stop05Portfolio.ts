// Stop 05 (Portfolio): Radial Ray-Tracing Shader SM Ring + Prismatic Lens Core + GDDR7

import { OctahedronGeometry } from "three";
import {
  createBgaBallPerimeter,
  createChamferedPackage,
  createCoplanarSiliconBridges,
  createEdgeBusManifold,
  createLocalSynapticHalo,
  createPrecisionTorus,
  createSkivedFinArray,
  createSmdCapacitorRing,
  createVentralDockCollar,
  mergePartsWithUV,
  type BuiltStopNeuronData,
  type CoplanarBridgeSpec,
  type EdgeBusBankSpec,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Nested Jewel Soma: 12-Blade SM Core & Prismatic Core inside Crystal Lens Canopy
  const innerPrism = new OctahedronGeometry(0.145, 0);
  innerPrism.scale(1.0, 1.1, 1.0);
  innerPrism.translate(0, 0.125, 0);

  const somaCoreParts = [
    createChamferedPackage({
      width: 1.34,
      depth: 1.34,
      height: 0.036,
      sides: 12,
      bevelSize: 0.01,
      bevelThickness: 0.008,
      ty: -0.04,
    }),
    createPrecisionTorus(0.22, 0.012, 0, 0.04, 0),
    createPrecisionTorus(0.48, 0.01, 0, 0.018, 0),
    innerPrism,
  ];

  const outerPrism = new OctahedronGeometry(0.2, 0);
  outerPrism.scale(1.05, 1.18, 1.05);
  outerPrism.translate(0, 0.132, 0);

  const somaShellParts = [
    createChamferedPackage({
      width: 1.42,
      depth: 1.42,
      height: 0.064,
      sides: 12,
      bevelSize: 0.018,
      bevelThickness: 0.014,
      ty: -0.038,
    }),
    outerPrism,
  ];

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const sx = Math.sin(a) * 0.39;
    const sz = Math.cos(a) * 0.39;
    somaCoreParts.push(
      createChamferedPackage({
        width: 0.068,
        depth: 0.21,
        height: 0.054,
        cornerChamfer: 0.012,
        bevelSize: 0.006,
        bevelThickness: 0.006,
        tx: sx,
        ty: 0.028,
        tz: sz,
        ry: a,
      })
    );
    somaShellParts.push(
      createChamferedPackage({
        width: 0.1,
        depth: 0.255,
        height: 0.084,
        cornerChamfer: 0.018,
        bevelSize: 0.011,
        bevelThickness: 0.011,
        tx: sx,
        ty: 0.034,
        tz: sz,
        ry: a,
      })
    );
  }
  const somaCoreGeo = mergePartsWithUV(somaCoreParts);
  const somaShellGeo = mergePartsWithUV(somaShellParts);

  // 2. Memory & Thermal: 6 GDDR7 Nested Stacks + Interleaved Skived Cooling Fins
  const memCoreParts = [];
  const memShellParts = [];
  const radialBridges: CoplanarBridgeSpec[] = [];
  const sectorBanks: EdgeBusBankSpec[] = [];

  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i / 6) * Math.PI * 2;
    const mx = Math.sin(a) * 0.59;
    const mz = Math.cos(a) * 0.59;
    memCoreParts.push(
      createChamferedPackage({
        width: 0.15,
        depth: 0.082,
        height: 0.068,
        cornerChamfer: 0.012,
        bevelSize: 0.005,
        bevelThickness: 0.005,
        uvMode: "strata-side",
        tx: mx,
        ty: 0.032,
        tz: mz,
        ry: a,
      }),
      ...createSkivedFinArray({
        width: 0.14,
        height: 0.085,
        depth: 0.09,
        finCount: 7,
        tx: Math.sin(a + Math.PI / 6) * 0.57,
        ty: 0.032,
        tz: Math.cos(a + Math.PI / 6) * 0.57,
        ry: a + Math.PI / 6,
      })
    );
    memShellParts.push(
      createChamferedPackage({
        width: 0.194,
        depth: 0.122,
        height: 0.102,
        cornerChamfer: 0.018,
        bevelSize: 0.01,
        bevelThickness: 0.01,
        uvMode: "strata-side",
        tx: mx,
        ty: 0.036,
        tz: mz,
        ry: a,
      })
    );
    radialBridges.push({
      x: Math.sin(a) * 0.44,
      z: Math.cos(a) * 0.44,
      width: 0.046,
      depth: 0.14,
      y: 0.018,
      ry: a,
    });
    sectorBanks.push({
      angle: a,
      traceStartR: 0.5,
      couplerEdgeR: 0.69,
      landingR: 1.14,
      lanes: 3,
    });
  }
  const memoryCoreGeo = mergePartsWithUV(memCoreParts);
  const memoryShellGeo = mergePartsWithUV(memShellParts);

  // 3. 6 GDDR7-Aligned Shoreline Bus Manifolds + Coplanar Radial Bridges + Ventral Dock
  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks: sectorBanks,
    baseY: -0.028,
    dropY: 0.085,
    landingRingSides: 12,
  });

  const dendriteBusGeo = mergePartsWithUV([
    busGeo,
    ...createCoplanarSiliconBridges(radialBridges),
    createVentralDockCollar({ substrateBottomY: -0.068 }),
  ]);

  const smdMatrices = createSmdCapacitorRing(0.46, 0.46, -0.004, 7, 7, 2);
  const bgaMatrices = createBgaBallPerimeter(0.5, 0.5, -0.074, 10, 10);
  const haloPointsGeo = createLocalSynapticHalo(115, 0.62, 1.42, 505);

  return {
    textureFamily: "rt-vcache",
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
