// Stop 02 (Experience): 2.5D CoWoS-L Dual-Reticle AI Accelerator + 8x 12-Hi HBM3e

import {
  createBgaBallPerimeter,
  createChamferedPackage,
  createCoplanarSiliconBridges,
  createEdgeBusManifold,
  createLocalSynapticHalo,
  createSmdCapacitorRing,
  createVentralDockCollar,
  mergePartsWithUV,
  type BuiltStopNeuronData,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Nested Jewel Soma: Inset CoWoS-L Interposer & Dual-Reticle Dies inside Crystal Canopy
  const somaCoreGeo = mergePartsWithUV([
    createChamferedPackage({
      width: 1.22,
      depth: 0.98,
      height: 0.034,
      cornerChamfer: 0.07,
      pin1Chamfer: 0.05,
      bevelSize: 0.01,
      bevelThickness: 0.008,
      ty: -0.045,
    }),
    createChamferedPackage({
      width: 1.06,
      depth: 0.82,
      height: 0.022,
      cornerChamfer: 0.04,
      bevelSize: 0.006,
      bevelThickness: 0.006,
      ty: -0.012,
    }),
    createChamferedPackage({
      width: 0.31,
      depth: 0.48,
      height: 0.046,
      cornerChamfer: 0.022,
      pin1Chamfer: 0.018,
      bevelSize: 0.007,
      bevelThickness: 0.007,
      tx: -0.21,
      ty: 0.038,
      tz: 0,
    }),
    createChamferedPackage({
      width: 0.31,
      depth: 0.48,
      height: 0.046,
      cornerChamfer: 0.022,
      pin1Chamfer: 0.018,
      bevelSize: 0.007,
      bevelThickness: 0.007,
      tx: 0.21,
      ty: 0.038,
      tz: 0,
    }),
    createChamferedPackage({
      width: 0.12,
      depth: 0.38,
      height: 0.028,
      cornerChamfer: 0.014,
      bevelSize: 0.005,
      bevelThickness: 0.005,
      ty: 0.024,
    }),
  ]);

  const somaShellGeo = mergePartsWithUV([
    createChamferedPackage({
      width: 1.3,
      depth: 1.06,
      height: 0.064,
      cornerChamfer: 0.08,
      pin1Chamfer: 0.06,
      bevelSize: 0.018,
      bevelThickness: 0.016,
      ty: -0.042,
    }),
    createChamferedPackage({
      width: 0.37,
      depth: 0.54,
      height: 0.082,
      cornerChamfer: 0.032,
      pin1Chamfer: 0.024,
      bevelSize: 0.014,
      bevelThickness: 0.014,
      tx: -0.21,
      ty: 0.046,
      tz: 0,
    }),
    createChamferedPackage({
      width: 0.37,
      depth: 0.54,
      height: 0.082,
      cornerChamfer: 0.032,
      pin1Chamfer: 0.024,
      bevelSize: 0.014,
      bevelThickness: 0.014,
      tx: 0.21,
      ty: 0.046,
      tz: 0,
    }),
  ]);

  // 2. Memory: 8 Inset 12-Hi HBM3e DRAM Cores inside Beveled Crystal Caps
  const hbmCoreParts = [];
  const hbmShellParts = [];
  for (const sx of [-0.48, 0.48] as const) {
    for (let i = 0; i < 4; i++) {
      const sz = -0.3 + i * 0.2;
      hbmCoreParts.push(
        createChamferedPackage({
          width: 0.13,
          depth: 0.15,
          height: 0.022,
          cornerChamfer: 0.014,
          bevelSize: 0.004,
          bevelThickness: 0.004,
          tx: sx,
          ty: 0.018,
          tz: sz,
        }),
        createChamferedPackage({
          width: 0.084,
          depth: 0.106,
          height: 0.118,
          cornerChamfer: 0.01,
          bevelSize: 0.005,
          bevelThickness: 0.005,
          uvMode: "strata-side",
          tx: sx,
          ty: 0.1,
          tz: sz,
        })
      );
      hbmShellParts.push(
        createChamferedPackage({
          width: 0.122,
          depth: 0.144,
          height: 0.156,
          cornerChamfer: 0.014,
          bevelSize: 0.01,
          bevelThickness: 0.01,
          uvMode: "strata-side",
          tx: sx,
          ty: 0.105,
          tz: sz,
        })
      );
    }
  }
  const memoryCoreGeo = mergePartsWithUV(hbmCoreParts);
  const memoryShellGeo = mergePartsWithUV(hbmShellParts);

  // 3. North/South Shoreline Dual-Bank Manifolds (clearing East/West HBM3e banks)
  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks: [
      { angle: -0.24, traceStartR: 0.34, couplerEdgeR: 0.53, landingR: 1.02, lanes: 4 },
      { angle: 0.24, traceStartR: 0.34, couplerEdgeR: 0.53, landingR: 1.02, lanes: 4 },
      { angle: Math.PI - 0.24, traceStartR: 0.34, couplerEdgeR: 0.53, landingR: 1.02, lanes: 4 },
      { angle: Math.PI + 0.24, traceStartR: 0.34, couplerEdgeR: 0.53, landingR: 1.02, lanes: 4 },
    ],
    baseY: -0.032,
    dropY: 0.085,
    landingRingSides: 4,
    landingWidth: 1.88,
    landingDepth: 2.12,
  });

  // Coplanar NV-HBI + HBM-to-Reticle Silicon Bridges
  const coplanarBridges = createCoplanarSiliconBridges([
    { x: 0, z: 0, width: 0.11, depth: 0.36, y: 0.042 },
    { x: -0.39, z: -0.2, width: 0.085, depth: 0.075, y: 0.014 },
    { x: -0.39, z: 0.2, width: 0.085, depth: 0.075, y: 0.014 },
    { x: 0.39, z: -0.2, width: 0.085, depth: 0.075, y: 0.014 },
    { x: 0.39, z: 0.2, width: 0.085, depth: 0.075, y: 0.014 },
  ]);

  const dendriteBusGeo = mergePartsWithUV([
    busGeo,
    ...coplanarBridges,
    createVentralDockCollar({ substrateBottomY: -0.068 }),
  ]);

  const smdMatrices = [
    ...createSmdCapacitorRing(0.42, 0.36, 0.014, 12, 4, 2),
    ...createSmdCapacitorRing(0.59, 0.47, -0.015, 10, 6, 1),
  ];
  const bgaMatrices = createBgaBallPerimeter(0.58, 0.46, -0.078, 12, 10);
  const haloPointsGeo = createLocalSynapticHalo(120, 0.58, 1.38, 202);

  return {
    textureFamily: "cowos-accelerator",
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
