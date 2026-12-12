// Stop 06 (Education): Curved C-Arch Hybrid-Bonded 3D V-Cache & 16-Hi HBM4 Vault

import {
  createArchedJumpers,
  createBgaBallPerimeter,
  createChamferedPackage,
  createHybridSiliconInterconnect,
  createLocalSynapticHalo,
  createPrecisionTorus,
  createSmdCapacitorRing,
  mergePartsWithUV,
  type BuiltStopNeuronData,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  const somaParts = [
    createChamferedPackage({
      width: 1.16,
      depth: 1.16,
      height: 0.052,
      sides: 8,
      bevelSize: 0.016,
      bevelThickness: 0.012,
      ty: -0.04,
    }),
    // Central hybrid-bonded logic controller die
    createChamferedPackage({
      width: 0.42,
      depth: 0.42,
      height: 0.068,
      cornerChamfer: 0.04,
      pin1Chamfer: 0.02,
      bevelSize: 0.009,
      bevelThickness: 0.008,
      ty: 0.022,
    }),
    createPrecisionTorus(0.44, 0.013, 0, 0.004, 0),
  ];

  const towerParts = [];
  const bondArcs = [];
  const count = 5;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const angle = -Math.PI * 0.68 + t * Math.PI * 1.36;
    const radius = 0.46;
    const px = Math.sin(angle) * radius;
    const pz = Math.cos(angle) * radius;
    const height = 0.16 + Math.sin(t * Math.PI) * 0.19;

    // Logic base pedestal under each tower
    somaParts.push(
      createChamferedPackage({
        width: 0.22,
        depth: 0.22,
        height: 0.044,
        cornerChamfer: 0.024,
        bevelSize: 0.006,
        bevelThickness: 0.006,
        tx: px,
        ty: -0.005,
        tz: pz,
        ry: angle,
      })
    );

    // 16-Hi HBM4 / 3D V-Cache crystalline tower (`strata-side` UVs)
    towerParts.push(
      createChamferedPackage({
        width: 0.156,
        depth: 0.156,
        height,
        cornerChamfer: 0.018,
        bevelSize: 0.008,
        bevelThickness: 0.007,
        uvMode: "strata-side",
        tx: px,
        ty: height * 0.5 + 0.018,
        tz: pz,
        ry: angle,
      })
    );

    // Triple curved gold bond-wire arcs linking each tower back to the central base die
    for (const spread of [-0.045, 0, 0.045] as const) {
      const aSpread = angle + spread;
      bondArcs.push({
        from: [Math.sin(aSpread) * 0.34, 0.04, Math.cos(aSpread) * 0.34] as [number, number, number],
        to: [Math.sin(aSpread) * 0.16, 0.055, Math.cos(aSpread) * 0.16] as [number, number, number],
        archH: 0.065,
        radius: 0.0055,
      });
    }
  }
  towerParts.push(...createArchedJumpers(bondArcs));

  const somaGeo = mergePartsWithUV(somaParts);
  const memoryGeo = mergePartsWithUV(towerParts);

  const dendriteGeo = createHybridSiliconInterconnect({
    ports: 8,
    innerR: 0.5,
    outerR: 1.04,
    baseY: -0.028,
    seedOffset: 606,
    strandsPerPort: 2,
    spreadY: 0.11,
    rotationOffset: Math.PI / 8,
  });

  const smdMatrices = createSmdCapacitorRing(0.41, 0.41, -0.005, 6, 6, 2);
  const bgaMatrices = createBgaBallPerimeter(0.46, 0.46, -0.074, 9, 9);
  const haloPointsGeo = createLocalSynapticHalo(110, 0.54, 1.28, 606);

  return {
    textureFamily: "rt-vcache",
    somaGeo,
    memoryGeo,
    dendriteGeo,
    smdMatrices,
    bgaMatrices,
    haloPointsGeo,
  };
}
