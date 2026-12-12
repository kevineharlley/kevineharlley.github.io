// Stop 04 (Skills): 4x4 Systolic Tensor NPU + Skived 2nm GAAFET Fins + 224G SerDes

import {
  createBgaBallPerimeter,
  createChamferedPackage,
  createCoplanarSiliconBridges,
  createEdgeBusManifold,
  createLocalSynapticHalo,
  createSkivedFinArray,
  createSmdCapacitorRing,
  createVentralDockCollar,
  mergePartsWithUV,
  type BuiltStopNeuronData,
  type CoplanarBridgeSpec,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Nested Jewel Soma: Inset 4x4 Systolic MAC Matrix inside Beveled Crystal Tensor Dome
  const somaCoreParts = [
    createChamferedPackage({
      width: 1.1,
      depth: 0.94,
      height: 0.036,
      cornerChamfer: 0.08,
      pin1Chamfer: 0.045,
      bevelSize: 0.01,
      bevelThickness: 0.008,
      ty: -0.042,
    }),
    createChamferedPackage({
      width: 0.6,
      depth: 0.58,
      height: 0.026,
      cornerChamfer: 0.035,
      bevelSize: 0.006,
      bevelThickness: 0.006,
      ty: 0.0,
    }),
  ];

  for (let ix = 0; ix < 4; ix++) {
    for (let iz = 0; iz < 4; iz++) {
      somaCoreParts.push(
        createChamferedPackage({
          width: 0.082,
          depth: 0.082,
          height: 0.044,
          cornerChamfer: 0.012,
          bevelSize: 0.005,
          bevelThickness: 0.005,
          tx: -0.225 + ix * 0.15,
          ty: 0.042,
          tz: -0.225 + iz * 0.15,
        })
      );
    }
  }
  const somaCoreGeo = mergePartsWithUV(somaCoreParts);

  const somaShellGeo = mergePartsWithUV([
    createChamferedPackage({
      width: 1.18,
      depth: 1.02,
      height: 0.064,
      cornerChamfer: 0.09,
      pin1Chamfer: 0.05,
      bevelSize: 0.018,
      bevelThickness: 0.016,
      ty: -0.04,
    }),
    createChamferedPackage({
      width: 0.7,
      depth: 0.68,
      height: 0.096,
      cornerChamfer: 0.055,
      bevelSize: 0.018,
      bevelThickness: 0.016,
      ty: 0.034,
    }),
  ]);

  // 2. Exposed Anodized Skived GAAFET Fin Combs (E/W banks — no outer glass cap)
  const memoryCoreGeo = mergePartsWithUV([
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
  ]);

  // 3. North/South Shoreline Dual-Bank Manifolds (clearing E/W skived fins) + 10 Coplanar SerDes Lanes
  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks: [
      { angle: -0.26, traceStartR: 0.34, couplerEdgeR: 0.51, landingR: 1.0, lanes: 4 },
      { angle: 0.26, traceStartR: 0.34, couplerEdgeR: 0.51, landingR: 1.0, lanes: 4 },
      { angle: Math.PI - 0.26, traceStartR: 0.34, couplerEdgeR: 0.51, landingR: 1.0, lanes: 4 },
      { angle: Math.PI + 0.26, traceStartR: 0.34, couplerEdgeR: 0.51, landingR: 1.0, lanes: 4 },
    ],
    baseY: -0.028,
    dropY: 0.085,
    landingRingSides: 4,
    landingWidth: 1.82,
    landingDepth: 2.08,
  });

  const serdesBridges: CoplanarBridgeSpec[] = [];
  for (let lane = -2; lane <= 2; lane++) {
    const zOff = lane * 0.11;
    serdesBridges.push(
      { x: -0.345, z: zOff, width: 0.085, depth: 0.024, y: 0.016 },
      { x: 0.345, z: zOff, width: 0.085, depth: 0.024, y: 0.016 }
    );
  }

  const dendriteBusGeo = mergePartsWithUV([
    busGeo,
    ...createCoplanarSiliconBridges(serdesBridges),
    createVentralDockCollar({ substrateBottomY: -0.068 }),
  ]);

  const smdMatrices = createSmdCapacitorRing(0.39, 0.42, -0.006, 8, 5, 2);
  const bgaMatrices = createBgaBallPerimeter(0.52, 0.44, -0.076, 11, 9);
  const haloPointsGeo = createLocalSynapticHalo(115, 0.52, 1.32, 404);

  return {
    textureFamily: "npu-signal",
    somaCoreGeo,
    somaShellGeo,
    memoryCoreGeo,
    memoryShellGeo: null,
    dendriteBusGeo,
    dendriteRibbonGeo: ribbonGeo,
    smdMatrices,
    bgaMatrices,
    haloPointsGeo,
  };
}
