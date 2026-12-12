// Stop 03 (Competencies): 3x3 UCIe Heterogeneous Multi-Chiplet Mesh & EMIB Bridges

import {
  createArchedJumpers,
  createBgaBallPerimeter,
  createChamferedPackage,
  createCylindricalPart,
  createHybridSiliconInterconnect,
  createLocalSynapticHalo,
  createSmdCapacitorRing,
  mergePartsWithUV,
  type BuiltStopNeuronData,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  const somaParts = [
    createChamferedPackage({
      width: 1.18,
      depth: 1.18,
      height: 0.052,
      sides: 8,
      bevelSize: 0.016,
      bevelThickness: 0.014,
      ty: -0.04,
    }),
  ];

  // 3x3 beveled heterogeneous chiplets with varied elevations
  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) {
      const isCenter = gx === 0 && gz === 0;
      const h = isCenter ? 0.115 : 0.052 + ((Math.abs(gx) + Math.abs(gz)) % 2) * 0.018;
      const w = isCenter ? 0.27 : 0.23;
      somaParts.push(
        createChamferedPackage({
          width: w,
          depth: w,
          height: h,
          cornerChamfer: 0.025,
          pin1Chamfer: 0.018,
          bevelSize: 0.008,
          bevelThickness: 0.008,
          tx: gx * 0.31,
          ty: h * 0.5 - 0.01,
          tz: gz * 0.31,
        })
      );
    }
  }
  const somaGeo = mergePartsWithUV(somaParts);

  // Embedded EMIB silicon bridge substrates + arched optical die-to-die jumpers + TSV pillars
  const bridgeParts = [];
  const bridgeArcs: Array<{
    from: [number, number, number];
    to: [number, number, number];
    archH: number;
    radius?: number;
  }> = [];

  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) {
      if (gx < 1) {
        bridgeParts.push(
          createChamferedPackage({
            width: 0.12,
            depth: 0.11,
            height: 0.032,
            cornerChamfer: 0.01,
            bevelSize: 0.004,
            bevelThickness: 0.004,
            tx: gx * 0.31 + 0.155,
            ty: 0.005,
            tz: gz * 0.31,
          })
        );
        bridgeArcs.push({
          from: [gx * 0.31 + 0.09, 0.045, gz * 0.31],
          to: [(gx + 1) * 0.31 - 0.09, 0.045, gz * 0.31],
          archH: 0.045,
          radius: 0.0065,
        });
      }
      if (gz < 1) {
        bridgeParts.push(
          createChamferedPackage({
            width: 0.11,
            depth: 0.12,
            height: 0.032,
            cornerChamfer: 0.01,
            bevelSize: 0.004,
            bevelThickness: 0.004,
            tx: gx * 0.31,
            ty: 0.005,
            tz: gz * 0.31 + 0.155,
          })
        );
        bridgeArcs.push({
          from: [gx * 0.31, 0.045, gz * 0.31 + 0.09],
          to: [gx * 0.31, 0.045, (gz + 1) * 0.31 - 0.09],
          archH: 0.045,
          radius: 0.0065,
        });
      }
    }
  }
  bridgeParts.push(...createArchedJumpers(bridgeArcs));

  for (const sx of [-0.46, 0.46] as const) {
    for (const sz of [-0.46, 0.46] as const) {
      bridgeParts.push(createCylindricalPart(0.022, 0.026, 0.14, 14, sx, 0.04, sz));
    }
  }
  const memoryGeo = mergePartsWithUV(bridgeParts);

  const dendriteGeo = createHybridSiliconInterconnect({
    ports: 8,
    innerR: 0.52,
    outerR: 1.08,
    baseY: -0.028,
    seedOffset: 303,
    strandsPerPort: 2,
    spreadY: 0.11,
    rotationOffset: Math.PI / 8,
  });

  const smdMatrices = createSmdCapacitorRing(0.47, 0.47, -0.005, 8, 8, 2);
  const bgaMatrices = createBgaBallPerimeter(0.46, 0.46, -0.074, 10, 10);
  const haloPointsGeo = createLocalSynapticHalo(110, 0.56, 1.32, 303);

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
