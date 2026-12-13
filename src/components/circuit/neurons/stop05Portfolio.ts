// Stop 05 (Portfolio): Hexagonal Crystal Lens Hub + 6 Sector GPU/GDDR7 Pods (6 Sub-Modules)

import {
  createBgaBallPerimeter,
  createChamferedPackage,
  createCoplanarSiliconBridges,
  createEdgeBusManifold,
  createLocalSynapticHalo,
  createPrecisionTorus,
  createSkivedFinArray,
  createSmdCapacitorRing,
  createVentralDockCollar,
  mergePartsWithUV,
  tagSubPart,
  type BuiltStopNeuronData,
  type CoplanarBridgeSpec,
  type EdgeBusBankSpec,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Sleek Low-Profile Hexagonal Crystal Lens Hub + Compact 12-Sided Base Carrier
  const somaCoreParts = [
    createChamferedPackage({
      width: 1.2,
      depth: 1.2,
      height: 0.036,
      sides: 12,
      bevelSize: 0.01,
      bevelThickness: 0.008,
      ty: -0.04,
    }),
    createChamferedPackage({
      width: 0.34,
      depth: 0.34,
      height: 0.056,
      sides: 6,
      bevelSize: 0.009,
      bevelThickness: 0.008,
      ty: 0.022,
    }),
    createPrecisionTorus(0.22, 0.011, 0, 0.04, 0),
  ];

  const somaShellParts = [
    // Low-profile beveled hexagonal crystal hub lens (no outer floating ring or carrier glass shell)
    createChamferedPackage({
      width: 0.42,
      depth: 0.42,
      height: 0.088,
      sides: 6,
      bevelSize: 0.018,
      bevelThickness: 0.014,
      ty: 0.034,
    }),
  ];

  // 2. 6 Compact Hexagonal Sector GPU + GDDR7 Pods (Sub-Modules 0..5 at k * 60°)
  const memCoreParts = [];
  const memShellParts = [];
  const radialBridges: CoplanarBridgeSpec[] = [];
  const sectorBanks: EdgeBusBankSpec[] = [];
  const subModuleCenters: [number, number, number][] = [];

  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const gx = Math.sin(a) * 0.34;
    const gz = Math.cos(a) * 0.34;
    const mx = Math.sin(a) * 0.52;
    const mz = Math.cos(a) * 0.52;
    subModuleCenters.push([
      Number((Math.sin(a) * 0.43).toFixed(3)),
      0.03,
      Number((Math.cos(a) * 0.43).toFixed(3)),
    ]);

    somaCoreParts.push(
      tagSubPart(
        createChamferedPackage({
          width: 0.14,
          depth: 0.18,
          height: 0.048,
          cornerChamfer: 0.018,
          bevelSize: 0.006,
          bevelThickness: 0.006,
          tx: gx,
          ty: 0.024,
          tz: gz,
          ry: a,
        }),
        k
      )
    );
    somaShellParts.push(
      tagSubPart(
        createChamferedPackage({
          width: 0.18,
          depth: 0.22,
          height: 0.074,
          cornerChamfer: 0.024,
          bevelSize: 0.012,
          bevelThickness: 0.011,
          tx: gx,
          ty: 0.03,
          tz: gz,
          ry: a,
        }),
        k
      )
    );

    memCoreParts.push(
      tagSubPart(
        createChamferedPackage({
          width: 0.15,
          depth: 0.082,
          height: 0.062,
          cornerChamfer: 0.012,
          bevelSize: 0.005,
          bevelThickness: 0.005,
          uvMode: "strata-side",
          tx: mx,
          ty: 0.028,
          tz: mz,
          ry: a,
        }),
        k
      ),
      ...createSkivedFinArray({
        width: 0.12,
        height: 0.06,
        depth: 0.08,
        finCount: 7,
        tx: Math.sin(a + Math.PI / 6) * 0.5,
        ty: 0.024,
        tz: Math.cos(a + Math.PI / 6) * 0.5,
        ry: a + Math.PI / 6,
      })
    );
    memShellParts.push(
      tagSubPart(
        createChamferedPackage({
          width: 0.192,
          depth: 0.12,
          height: 0.09,
          cornerChamfer: 0.018,
          bevelSize: 0.01,
          bevelThickness: 0.01,
          uvMode: "strata-side",
          tx: mx,
          ty: 0.032,
          tz: mz,
          ry: a,
        }),
        k
      )
    );

    radialBridges.push({
      x: Math.sin(a) * 0.43,
      z: Math.cos(a) * 0.43,
      width: 0.048,
      depth: 0.1,
      y: 0.016,
      ry: a,
      subPartId: k,
    });
    sectorBanks.push({
      angle: a,
      traceStartR: 0.44,
      couplerEdgeR: 0.58,
      lanes: 3,
      subPartId: k,
    });
  }

  const somaCoreGeo = mergePartsWithUV(somaCoreParts);
  const somaShellGeo = mergePartsWithUV(somaShellParts);
  const memoryCoreGeo = mergePartsWithUV(memCoreParts);
  const memoryShellGeo = mergePartsWithUV(memShellParts);

  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks: sectorBanks,
    baseY: -0.028,
  });

  const dendriteBusGeo = mergePartsWithUV([
    busGeo,
    ...createCoplanarSiliconBridges(radialBridges),
    createVentralDockCollar({ substrateBottomY: -0.068 }),
  ]);

  const smdMatrices = createSmdCapacitorRing(0.42, 0.42, -0.004, 7, 7, 2);
  const bgaMatrices = createBgaBallPerimeter(0.45, 0.45, -0.074, 10, 10);
  const haloPointsGeo = createLocalSynapticHalo(28, 0.5, 0.8, 505);

  return {
    textureFamily: "rt-vcache",
    somaCoreGeo,
    somaShellGeo,
    memoryCoreGeo,
    memoryShellGeo,
    dendriteBusGeo,
    dendriteRibbonGeo: ribbonGeo,
    smdMatrices,
    bgaMatrices,
    haloPointsGeo,
    subModuleCenters,
  };
}
