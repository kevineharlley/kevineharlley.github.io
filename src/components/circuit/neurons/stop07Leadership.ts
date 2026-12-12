// Stop 07 (Leadership): Multi-Core RISC-V Timing Cluster + Symmetric H-Tree Clock

import {
  createArchedJumpers,
  createBgaBallPerimeter,
  createChamferedPackage,
  createHybridSiliconInterconnect,
  createLocalSynapticHalo,
  createSmdCapacitorRing,
  mergePartsWithUV,
  type BuiltStopNeuronData,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Soma: Symmetric Carrier + Central Phase-Locked Synchronizer + 8 Chamfered RISC-V Cores
  const somaParts = [
    createChamferedPackage({
      width: 1.22,
      depth: 0.94,
      height: 0.052,
      cornerChamfer: 0.08,
      pin1Chamfer: 0.04,
      bevelSize: 0.015,
      bevelThickness: 0.012,
      ty: -0.04,
    }),
    createChamferedPackage({
      width: 0.24,
      depth: 0.24,
      height: 0.082,
      cornerChamfer: 0.03,
      bevelSize: 0.009,
      bevelThickness: 0.008,
      ty: 0.025,
    }),
  ];

  for (const sx of [-0.41, -0.21, 0.21, 0.41] as const) {
    for (const sz of [-0.23, 0.23] as const) {
      somaParts.push(
        createChamferedPackage({
          width: 0.145,
          depth: 0.165,
          height: 0.068,
          cornerChamfer: 0.018,
          pin1Chamfer: 0.012,
          bevelSize: 0.007,
          bevelThickness: 0.007,
          tx: sx,
          ty: 0.022,
          tz: sz,
        })
      );
    }
  }
  const somaGeo = mergePartsWithUV(somaParts);

  // 2. SRAM Banks + Symmetric Arched H-Tree Clock Distribution Fiber Links
  const memParts = [
    createChamferedPackage({ width: 0.14, depth: 0.24, height: 0.105, uvMode: "strata-side", tx: -0.45, ty: 0.042, tz: 0 }),
    createChamferedPackage({ width: 0.14, depth: 0.24, height: 0.105, uvMode: "strata-side", tx: 0.45, ty: 0.042, tz: 0 }),
    createChamferedPackage({ width: 0.26, depth: 0.12, height: 0.095, uvMode: "strata-side", tx: 0, ty: 0.038, tz: -0.32 }),
    createChamferedPackage({ width: 0.26, depth: 0.12, height: 0.095, uvMode: "strata-side", tx: 0, ty: 0.038, tz: 0.32 }),
    ...createArchedJumpers([
      { from: [-0.31, 0.03, 0], to: [0.31, 0.03, 0], archH: 0.085, radius: 0.007 },
      { from: [-0.31, 0.03, -0.16], to: [-0.31, 0.03, 0.16], archH: 0.055, radius: 0.0065 },
      { from: [0.31, 0.03, -0.16], to: [0.31, 0.03, 0.16], archH: 0.055, radius: 0.0065 },
      { from: [0, 0.04, -0.24], to: [0, 0.04, 0.24], archH: 0.075, radius: 0.0065 },
    ]),
  ];
  const memoryGeo = mergePartsWithUV(memParts);

  const dendriteGeo = createHybridSiliconInterconnect({
    ports: 8,
    innerR: 0.5,
    outerR: 1.04,
    baseY: -0.026,
    seedOffset: 707,
    strandsPerPort: 2,
    spreadY: 0.1,
  });

  const smdMatrices = createSmdCapacitorRing(0.52, 0.39, -0.006, 10, 6, 2);
  const bgaMatrices = createBgaBallPerimeter(0.54, 0.4, -0.074, 11, 8);
  const haloPointsGeo = createLocalSynapticHalo(105, 0.54, 1.28, 707);

  return {
    textureFamily: "npu-signal",
    somaGeo,
    memoryGeo,
    dendriteGeo,
    smdMatrices,
    bgaMatrices,
    haloPointsGeo,
  };
}
