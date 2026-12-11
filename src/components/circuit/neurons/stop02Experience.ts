// Stop 02 (Experience): 2.5D CoWoS-L Dual-Reticle AI Accelerator + 8x 12-Hi HBM3e

import {
  createArchedJumpers,
  createBgaBallPerimeter,
  createChamferedPackage,
  createLocalSynapticHalo,
  createOrganicDendriteArbor,
  createSmdCapacitorRing,
  mergePartsWithUV,
  type BuiltStopNeuronData,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Soma: Multi-Tier CoWoS-L Substrate + Silicon Interposer + Dual-Reticle AI Dies + NV-HBI Bridge
  const somaGeo = mergePartsWithUV([
    // Organic BGA carrier substrate with pin-1 fiducial notch
    createChamferedPackage({
      width: 1.3,
      depth: 1.06,
      height: 0.048,
      cornerChamfer: 0.08,
      pin1Chamfer: 0.06,
      bevelSize: 0.014,
      bevelThickness: 0.012,
      ty: -0.045,
    }),
    // Embedded silicon interposer
    createChamferedPackage({
      width: 1.14,
      depth: 0.9,
      height: 0.032,
      cornerChamfer: 0.045,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      ty: -0.008,
    }),
    // Dual-reticle AI compute dies + central NV-HBI interconnect bridge
    createChamferedPackage({
      width: 0.36,
      depth: 0.54,
      height: 0.068,
      cornerChamfer: 0.028,
      pin1Chamfer: 0.022,
      bevelSize: 0.01,
      bevelThickness: 0.01,
      tx: -0.21,
      ty: 0.042,
      tz: 0,
    }),
    createChamferedPackage({
      width: 0.36,
      depth: 0.54,
      height: 0.068,
      cornerChamfer: 0.028,
      pin1Chamfer: 0.022,
      bevelSize: 0.01,
      bevelThickness: 0.01,
      tx: 0.21,
      ty: 0.042,
      tz: 0,
    }),
    createChamferedPackage({
      width: 0.14,
      depth: 0.42,
      height: 0.042,
      cornerChamfer: 0.016,
      bevelSize: 0.006,
      bevelThickness: 0.006,
      ty: 0.028,
    }),
  ]);

  // 2. Memory: 8 Chamfered 12-Hi HBM3e Memory Stacks + Micro-Base Pedestals + Signal Jumpers
  const hbmParts = [];
  for (const sx of [-0.48, 0.48] as const) {
    for (let i = 0; i < 4; i++) {
      const sz = -0.3 + i * 0.2;
      // Logic base die pedestal
      hbmParts.push(
        createChamferedPackage({
          width: 0.135,
          depth: 0.155,
          height: 0.026,
          cornerChamfer: 0.015,
          bevelSize: 0.005,
          bevelThickness: 0.004,
          tx: sx,
          ty: 0.02,
          tz: sz,
        })
      );
      // 12-Hi DRAM cube stack (`strata-side` UV for crisp horizontal wafer layers)
      hbmParts.push(
        createChamferedPackage({
          width: 0.112,
          depth: 0.136,
          height: 0.145,
          cornerChamfer: 0.012,
          bevelSize: 0.006,
          bevelThickness: 0.006,
          uvMode: "strata-side",
          tx: sx,
          ty: 0.105,
          tz: sz,
        })
      );
    }
  }
  hbmParts.push(
    ...createArchedJumpers([
      { from: [-0.42, 0.04, -0.2], to: [-0.36, 0.05, -0.2], archH: 0.04, radius: 0.006 },
      { from: [-0.42, 0.04, 0.2], to: [-0.36, 0.05, 0.2], archH: 0.04, radius: 0.006 },
      { from: [0.42, 0.04, -0.2], to: [0.36, 0.05, -0.2], archH: 0.04, radius: 0.006 },
      { from: [0.42, 0.04, 0.2], to: [0.36, 0.05, 0.2], archH: 0.04, radius: 0.006 },
    ])
  );
  const memoryGeo = mergePartsWithUV(hbmParts);

  // 3. Organic Curved Copper-Optical Dendritic Routing Arbor
  const dendriteGeo = createOrganicDendriteArbor({
    roots: 12,
    innerR: 0.56,
    outerR: 1.18,
    baseY: -0.038,
    seedOffset: 202,
    trunkRadius: 0.025,
    spreadY: 0.16,
  });

  // 136 SMD decoupling capacitors framing top/bottom edges & HBM perimeter + 96 BGA balls
  const smdMatrices = [
    ...createSmdCapacitorRing(0.42, 0.36, 0.014, 12, 4, 2),
    ...createSmdCapacitorRing(0.59, 0.47, -0.015, 10, 6, 1),
  ];
  const bgaMatrices = createBgaBallPerimeter(0.58, 0.46, -0.078, 12, 10);
  const haloPointsGeo = createLocalSynapticHalo(120, 0.58, 1.38, 202);

  return {
    textureFamily: "cowos-accelerator",
    somaGeo,
    memoryGeo,
    dendriteGeo,
    smdMatrices,
    bgaMatrices,
    haloPointsGeo,
  };
}
