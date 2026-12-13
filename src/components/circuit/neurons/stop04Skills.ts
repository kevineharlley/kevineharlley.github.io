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
  // Compact base NPU carrier & logic plate (no substrate-wide glass dome)
  const somaCoreParts = [
    createChamferedPackage({
      width: 1.1,
      depth: 0.96,
      height: 0.036,
      cornerChamfer: 0.08,
      pin1Chamfer: 0.042,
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
  const somaShellParts = [];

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

  // Exposed Anodized Skived GAAFET Fin Combs (low-profile E/W banks, untagged base -1)
  const memoryCoreGeo = mergePartsWithUV([
    ...createSkivedFinArray({
      width: 0.12,
      height: 0.062,
      depth: 0.56,
      finCount: 12,
      tx: -0.45,
      ty: 0.024,
      tz: 0,
    }),
    ...createSkivedFinArray({
      width: 0.12,
      height: 0.062,
      depth: 0.56,
      finCount: 12,
      tx: 0.45,
      ty: 0.024,
      tz: 0,
    }),
  ]);

  // N/S 224G SerDes Edge Manifolds tagged to NW (0), NE (1), Center (2), SW (3), SE (4)
  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks: [
      { angle: Math.PI + 0.34, traceStartR: 0.32, couplerEdgeR: 0.49, lanes: 4, subPartId: 0 },
      { angle: Math.PI - 0.34, traceStartR: 0.32, couplerEdgeR: 0.49, lanes: 4, subPartId: 1 },
      { angle: 0, traceStartR: 0.28, couplerEdgeR: 0.49, lanes: 4, subPartId: 2 },
      { angle: -0.34, traceStartR: 0.32, couplerEdgeR: 0.49, lanes: 4, subPartId: 3 },
      { angle: 0.34, traceStartR: 0.32, couplerEdgeR: 0.49, lanes: 4, subPartId: 4 },
    ],
    baseY: -0.028,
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

  const smdMatrices = createSmdCapacitorRing(0.39, 0.41, -0.006, 8, 5, 2);
  const bgaMatrices = createBgaBallPerimeter(0.49, 0.42, -0.074, 11, 9);
  const haloPointsGeo = createLocalSynapticHalo(26, 0.46, 0.74, 404);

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
