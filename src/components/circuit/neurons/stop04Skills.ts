// Stop 04 (Skills): 4x4 Systolic Tensor NPU + Skived 2nm GAAFET Fins + 224G SerDes

import {
  createArchedJumpers,
  createBgaBallPerimeter,
  createChamferedPackage,
  createHybridSiliconInterconnect,
  createLocalSynapticHalo,
  createSkivedFinArray,
  createSmdCapacitorRing,
  mergePartsWithUV,
  type BuiltStopNeuronData,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Soma: Multi-tier NPU Substrate + Central Logic Die + 4x4 Beveled Systolic MAC Matrix
  const somaParts = [
    createChamferedPackage({
      width: 1.18,
      depth: 1.02,
      height: 0.052,
      cornerChamfer: 0.09,
      pin1Chamfer: 0.05,
      bevelSize: 0.015,
      bevelThickness: 0.012,
      ty: -0.042,
    }),
    createChamferedPackage({
      width: 0.68,
      depth: 0.66,
      height: 0.038,
      cornerChamfer: 0.04,
      bevelSize: 0.009,
      bevelThickness: 0.008,
      ty: 0.0,
    }),
  ];

  for (let ix = 0; ix < 4; ix++) {
    for (let iz = 0; iz < 4; iz++) {
      const px = -0.225 + ix * 0.15;
      const pz = -0.225 + iz * 0.15;
      somaParts.push(
        createChamferedPackage({
          width: 0.11,
          depth: 0.11,
          height: 0.058,
          cornerChamfer: 0.014,
          bevelSize: 0.006,
          bevelThickness: 0.006,
          tx: px,
          ty: 0.046,
          tz: pz,
        })
      );
    }
  }
  const somaGeo = mergePartsWithUV(somaParts);

  // 2. Memory / Gate Array: Flanking High-Density 14-Blade Skived GAAFET Fin Combs + SerDes Jumpers
  const memParts = [
    ...createSkivedFinArray({
      width: 0.14,
      height: 0.135,
      depth: 0.62,
      finCount: 12,
      tx: -0.45,
      ty: 0.05,
      tz: 0,
    }),
    ...createSkivedFinArray({
      width: 0.14,
      height: 0.135,
      depth: 0.62,
      finCount: 12,
      tx: 0.45,
      ty: 0.05,
      tz: 0,
    }),
  ];

  const serdesArcs = [];
  for (let lane = -2; lane <= 2; lane++) {
    const zOff = lane * 0.11;
    serdesArcs.push(
      { from: [-0.38, 0.03, zOff] as [number, number, number], to: [-0.31, 0.04, zOff] as [number, number, number], archH: 0.035, radius: 0.0055 },
      { from: [0.38, 0.03, zOff] as [number, number, number], to: [0.31, 0.04, zOff] as [number, number, number], archH: 0.035, radius: 0.0055 }
    );
  }
  memParts.push(...createArchedJumpers(serdesArcs));
  const memoryGeo = mergePartsWithUV(memParts);

  // 3. Hybrid 45° SerDes PCB-to-Optical Interconnect Bus
  const dendriteGeo = createHybridSiliconInterconnect({
    ports: 8,
    innerR: 0.5,
    outerR: 1.06,
    baseY: -0.028,
    seedOffset: 404,
    strandsPerPort: 3,
    spreadY: 0.11,
  });

  const smdMatrices = createSmdCapacitorRing(0.39, 0.42, -0.006, 8, 5, 2);
  const bgaMatrices = createBgaBallPerimeter(0.52, 0.44, -0.076, 11, 9);
  const haloPointsGeo = createLocalSynapticHalo(115, 0.52, 1.32, 404);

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
