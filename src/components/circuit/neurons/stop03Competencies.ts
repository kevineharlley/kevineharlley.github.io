// Stop 03 (Competencies): 3x3 UCIe Heterogeneous Multi-Chiplet Mesh & EMIB Bridges

import {
  createBgaBallPerimeter,
  createChamferedPackage,
  createCoplanarSiliconBridges,
  createCylindricalPart,
  createEdgeBusManifold,
  createLocalSynapticHalo,
  createSmdCapacitorRing,
  createVentralDockCollar,
  mergePartsWithUV,
  type BuiltStopNeuronData,
  type CoplanarBridgeSpec,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Nested Jewel Soma: 3x3 Inset Silicon Chiplets inside Diamond-Beveled Crystal Canopies
  const somaCoreParts = [
    createChamferedPackage({
      width: 1.1,
      depth: 1.1,
      height: 0.036,
      sides: 8,
      bevelSize: 0.01,
      bevelThickness: 0.008,
      ty: -0.04,
    }),
  ];
  const somaShellParts = [
    createChamferedPackage({
      width: 1.18,
      depth: 1.18,
      height: 0.064,
      sides: 8,
      bevelSize: 0.018,
      bevelThickness: 0.015,
      ty: -0.038,
    }),
  ];

  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) {
      const isCenter = gx === 0 && gz === 0;
      const coreH = isCenter ? 0.088 : 0.038 + ((Math.abs(gx) + Math.abs(gz)) % 2) * 0.014;
      const coreW = isCenter ? 0.22 : 0.185;
      somaCoreParts.push(
        createChamferedPackage({
          width: coreW,
          depth: coreW,
          height: coreH,
          cornerChamfer: 0.02,
          pin1Chamfer: 0.014,
          bevelSize: 0.006,
          bevelThickness: 0.006,
          tx: gx * 0.31,
          ty: coreH * 0.5 - 0.008,
          tz: gz * 0.31,
        })
      );

      const shellH = isCenter ? 0.125 : 0.062 + ((Math.abs(gx) + Math.abs(gz)) % 2) * 0.018;
      const shellW = isCenter ? 0.275 : 0.235;
      somaShellParts.push(
        createChamferedPackage({
          width: shellW,
          depth: shellW,
          height: shellH,
          cornerChamfer: 0.028,
          pin1Chamfer: 0.018,
          bevelSize: 0.012,
          bevelThickness: 0.011,
          tx: gx * 0.31,
          ty: shellH * 0.5 - 0.006,
          tz: gz * 0.31,
        })
      );
    }
  }
  const somaCoreGeo = mergePartsWithUV(somaCoreParts);
  const somaShellGeo = mergePartsWithUV(somaShellParts);

  // 2. Embedded EMIB Pedestals + Corner TSV Optical Pillars (Core + Crystal Sleeves)
  const memCoreParts = [];
  const memShellParts = [];
  const emibSpecs: CoplanarBridgeSpec[] = [];

  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) {
      if (gx < 1) {
        const bx = gx * 0.31 + 0.155;
        const bz = gz * 0.31;
        memCoreParts.push(
          createChamferedPackage({
            width: 0.12,
            depth: 0.105,
            height: 0.024,
            cornerChamfer: 0.01,
            bevelSize: 0.004,
            bevelThickness: 0.004,
            tx: bx,
            ty: 0.004,
            tz: bz,
          })
        );
        emibSpecs.push({ x: bx, z: bz, width: 0.11, depth: 0.055, y: 0.022 });
      }
      if (gz < 1) {
        const bx = gx * 0.31;
        const bz = gz * 0.31 + 0.155;
        memCoreParts.push(
          createChamferedPackage({
            width: 0.105,
            depth: 0.12,
            height: 0.024,
            cornerChamfer: 0.01,
            bevelSize: 0.004,
            bevelThickness: 0.004,
            tx: bx,
            ty: 0.004,
            tz: bz,
          })
        );
        emibSpecs.push({ x: bx, z: bz, width: 0.055, depth: 0.11, y: 0.022 });
      }
    }
  }

  for (const sx of [-0.46, 0.46] as const) {
    for (const sz of [-0.46, 0.46] as const) {
      memCoreParts.push(createCylindricalPart(0.018, 0.021, 0.135, 14, sx, 0.04, sz));
      memShellParts.push(createCylindricalPart(0.03, 0.034, 0.155, 16, sx, 0.042, sz));
    }
  }
  const memoryCoreGeo = mergePartsWithUV(memCoreParts);
  const memoryShellGeo = mergePartsWithUV(memShellParts);

  // 3. Cardinal N/S/E/W Edge Bus Manifolds + Coplanar EMIB Bridges + Ventral Dock
  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks: [
      { angle: 0, traceStartR: 0.42, couplerEdgeR: 0.56, landingR: 1.04, lanes: 4 },
      { angle: Math.PI / 2, traceStartR: 0.42, couplerEdgeR: 0.56, landingR: 1.04, lanes: 4 },
      { angle: Math.PI, traceStartR: 0.42, couplerEdgeR: 0.56, landingR: 1.04, lanes: 4 },
      { angle: -Math.PI / 2, traceStartR: 0.42, couplerEdgeR: 0.56, landingR: 1.04, lanes: 4 },
    ],
    baseY: -0.028,
    dropY: 0.085,
    landingRingSides: 8,
  });

  const dendriteBusGeo = mergePartsWithUV([
    busGeo,
    ...createCoplanarSiliconBridges(emibSpecs),
    createVentralDockCollar({ substrateBottomY: -0.068 }),
  ]);

  const smdMatrices = createSmdCapacitorRing(0.47, 0.47, -0.005, 8, 8, 2);
  const bgaMatrices = createBgaBallPerimeter(0.46, 0.46, -0.074, 10, 10);
  const haloPointsGeo = createLocalSynapticHalo(110, 0.56, 1.32, 303);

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
