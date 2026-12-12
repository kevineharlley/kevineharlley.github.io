// Stop 04 (Skills): 5-Domain NPU Hub + E/W GAAFET Fins + N/S 224G SerDes (5 Sub-Modules)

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
  tagSubPart,
  type BuiltStopNeuronData,
  type CoplanarBridgeSpec,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // Base low-profile NPU carrier & logic plate (untagged -1)
  const somaCoreParts = [
    createChamferedPackage({
      width: 1.16,
      depth: 1.0,
      height: 0.036,
      cornerChamfer: 0.085,
      pin1Chamfer: 0.045,
      bevelSize: 0.01,
      bevelThickness: 0.008,
      ty: -0.042,
    }),
    createChamferedPackage({
      width: 0.72,
      depth: 0.7,
      height: 0.02,
      cornerChamfer: 0.035,
      bevelSize: 0.005,
      bevelThickness: 0.005,
      ty: -0.006,
    }),
  ];
  const somaShellParts = [
    createChamferedPackage({
      width: 1.22,
      depth: 1.06,
      height: 0.052,
      cornerChamfer: 0.09,
      pin1Chamfer: 0.05,
      bevelSize: 0.016,
      bevelThickness: 0.014,
      ty: -0.04,
    }),
  ];

  // 5 Distinct Domain NPU Pods: 0 (NW), 1 (NE), 2 (Center), 3 (SW), 4 (SE)
  const pods: readonly {
    id: number;
    x: number;
    z: number;
    coreW: number;
    shellW: number;
    coreH: number;
    shellH: number;
  }[] = [
    { id: 0, x: -0.24, z: -0.21, coreW: 0.19, shellW: 0.24, coreH: 0.044, shellH: 0.068 },
    { id: 1, x: 0.24, z: -0.21, coreW: 0.19, shellW: 0.24, coreH: 0.044, shellH: 0.068 },
    { id: 2, x: 0, z: 0, coreW: 0.22, shellW: 0.27, coreH: 0.064, shellH: 0.09 },
    { id: 3, x: -0.24, z: 0.21, coreW: 0.19, shellW: 0.24, coreH: 0.044, shellH: 0.068 },
    { id: 4, x: 0.24, z: 0.21, coreW: 0.19, shellW: 0.24, coreH: 0.044, shellH: 0.068 },
  ];

  const subModuleCenters: [number, number, number][] = [];
  for (const pod of pods) {
    subModuleCenters.push([pod.x, pod.id === 2 ? 0.05 : 0.03, pod.z]);
    somaCoreParts.push(
      tagSubPart(
        createChamferedPackage({
          width: pod.coreW,
          depth: pod.coreW,
          height: pod.coreH,
          cornerChamfer: 0.02,
          pin1Chamfer: 0.012,
          bevelSize: 0.006,
          bevelThickness: 0.006,
          tx: pod.x,
          ty: pod.coreH * 0.5 - 0.002,
          tz: pod.z,
        }),
        pod.id
      )
    );
    somaShellParts.push(
      tagSubPart(
        createChamferedPackage({
          width: pod.shellW,
          depth: pod.shellW,
          height: pod.shellH,
          cornerChamfer: 0.026,
          pin1Chamfer: 0.016,
          bevelSize: 0.012,
          bevelThickness: 0.011,
          tx: pod.x,
          ty: pod.shellH * 0.5,
          tz: pod.z,
        }),
        pod.id
      )
    );
  }

  const somaCoreGeo = mergePartsWithUV(somaCoreParts);
  const somaShellGeo = mergePartsWithUV(somaShellParts);

  // Exposed Anodized Skived GAAFET Fin Combs (E/W banks, untagged base -1)
  const memoryCoreGeo = mergePartsWithUV([
    ...createSkivedFinArray({
      width: 0.13,
      height: 0.115,
      depth: 0.6,
      finCount: 12,
      tx: -0.47,
      ty: 0.042,
      tz: 0,
    }),
    ...createSkivedFinArray({
      width: 0.13,
      height: 0.115,
      depth: 0.6,
      finCount: 12,
      tx: 0.47,
      ty: 0.042,
      tz: 0,
    }),
  ]);

  // N/S 224G SerDes Shoreline Manifolds tagged to NW (0), NE (1), Center (2), SW (3), SE (4)
  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks: [
      { angle: Math.PI + 0.34, traceStartR: 0.32, couplerEdgeR: 0.53, landingR: 1.02, lanes: 4, subPartId: 0 },
      { angle: Math.PI - 0.34, traceStartR: 0.32, couplerEdgeR: 0.53, landingR: 1.02, lanes: 4, subPartId: 1 },
      { angle: 0, traceStartR: 0.28, couplerEdgeR: 0.53, landingR: 1.02, lanes: 4, subPartId: 2 },
      { angle: -0.34, traceStartR: 0.32, couplerEdgeR: 0.53, landingR: 1.02, lanes: 4, subPartId: 3 },
      { angle: 0.34, traceStartR: 0.32, couplerEdgeR: 0.53, landingR: 1.02, lanes: 4, subPartId: 4 },
    ],
    baseY: -0.028,
    dropY: 0.085,
    landingRingSides: 4,
    landingWidth: 1.84,
    landingDepth: 2.08,
  });

  const serdesBridges: CoplanarBridgeSpec[] = [
    { x: -0.14, z: -0.12, width: 0.055, depth: 0.09, y: 0.016, ry: Math.PI / 4, subPartId: 0 },
    { x: 0.14, z: -0.12, width: 0.055, depth: 0.09, y: 0.016, ry: -Math.PI / 4, subPartId: 1 },
    { x: -0.14, z: 0.12, width: 0.055, depth: 0.09, y: 0.016, ry: -Math.PI / 4, subPartId: 3 },
    { x: 0.14, z: 0.12, width: 0.055, depth: 0.09, y: 0.016, ry: Math.PI / 4, subPartId: 4 },
    { x: -0.36, z: -0.16, width: 0.075, depth: 0.024, y: 0.016, subPartId: 0 },
    { x: 0.36, z: -0.16, width: 0.075, depth: 0.024, y: 0.016, subPartId: 1 },
    { x: -0.36, z: 0, width: 0.085, depth: 0.028, y: 0.016, subPartId: 2 },
    { x: 0.36, z: 0, width: 0.085, depth: 0.028, y: 0.016, subPartId: 2 },
    { x: -0.36, z: 0.16, width: 0.075, depth: 0.024, y: 0.016, subPartId: 3 },
    { x: 0.36, z: 0.16, width: 0.075, depth: 0.024, y: 0.016, subPartId: 4 },
  ];

  const dendriteBusGeo = mergePartsWithUV([
    busGeo,
    ...createCoplanarSiliconBridges(serdesBridges),
    createVentralDockCollar({ substrateBottomY: -0.068 }),
  ]);

  const smdMatrices = createSmdCapacitorRing(0.4, 0.43, -0.006, 8, 5, 2);
  const bgaMatrices = createBgaBallPerimeter(0.52, 0.44, -0.074, 11, 9);
  const haloPointsGeo = createLocalSynapticHalo(110, 0.54, 1.32, 404);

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
    subModuleCenters,
  };
}
