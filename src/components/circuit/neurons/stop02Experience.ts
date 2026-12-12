// Stop 02 (Experience): 2.5D CoWoS-L Dual-Reticle AI Accelerator + 8x HBM3e (5 Sub-Modules)

import {
  createBgaBallPerimeter,
  createChamferedPackage,
  createCoplanarSiliconBridges,
  createEdgeBusManifold,
  createLocalSynapticHalo,
  createSmdCapacitorRing,
  createVentralDockCollar,
  mergePartsWithUV,
  tagSubPart,
  type BuiltStopNeuronData,
  type CoplanarBridgeSpec,
  type EdgeBusBankSpec,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // Base low-profile CoWoS-L substrate & interposer (untagged -1)
  const somaCoreParts = [
    createChamferedPackage({
      width: 1.24,
      depth: 1.02,
      height: 0.036,
      cornerChamfer: 0.075,
      pin1Chamfer: 0.05,
      bevelSize: 0.01,
      bevelThickness: 0.008,
      ty: -0.044,
    }),
    createChamferedPackage({
      width: 1.08,
      depth: 0.86,
      height: 0.02,
      cornerChamfer: 0.04,
      bevelSize: 0.006,
      bevelThickness: 0.006,
      ty: -0.012,
    }),
  ];
  const somaShellParts = [
    createChamferedPackage({
      width: 1.3,
      depth: 1.08,
      height: 0.052,
      cornerChamfer: 0.08,
      pin1Chamfer: 0.055,
      bevelSize: 0.016,
      bevelThickness: 0.014,
      ty: -0.04,
    }),
  ];

  // Sub-Module 0: North KPI Crossbar Die
  somaCoreParts.push(
    tagSubPart(
      createChamferedPackage({
        width: 0.38,
        depth: 0.14,
        height: 0.044,
        cornerChamfer: 0.016,
        bevelSize: 0.006,
        bevelThickness: 0.006,
        tx: 0,
        ty: 0.026,
        tz: -0.34,
      }),
      0
    )
  );
  somaShellParts.push(
    tagSubPart(
      createChamferedPackage({
        width: 0.43,
        depth: 0.18,
        height: 0.07,
        cornerChamfer: 0.022,
        bevelSize: 0.012,
        bevelThickness: 0.012,
        tx: 0,
        ty: 0.032,
        tz: -0.34,
      }),
      0
    )
  );

  // Sub-Modules 1..4: NW (1), NE (2), SW (3), SE (4) Compute Reticles + Paired 2x HBM3e Stacks
  const quadrants: readonly { id: number; sx: -1 | 1; sz: -1 | 1; bankAngle: number }[] = [
    { id: 1, sx: -1, sz: -1, bankAngle: Math.PI + 0.34 },
    { id: 2, sx: 1, sz: -1, bankAngle: Math.PI - 0.34 },
    { id: 3, sx: -1, sz: 1, bankAngle: -0.32 },
    { id: 4, sx: 1, sz: 1, bankAngle: 0.32 },
  ];

  const hbmCoreParts = [];
  const hbmShellParts = [];
  const bridges: CoplanarBridgeSpec[] = [
    { x: 0, z: -0.22, width: 0.14, depth: 0.075, y: 0.016, subPartId: 0 },
  ];
  const banks: EdgeBusBankSpec[] = [
    { angle: Math.PI, traceStartR: 0.32, couplerEdgeR: 0.54, landingR: 1.02, lanes: 4, subPartId: 0 },
  ];
  const subModuleCenters: [number, number, number][] = [[0, 0.04, -0.34]];

  for (const q of quadrants) {
    const rx = q.sx * 0.2;
    const rz = q.sz * 0.15;
    subModuleCenters.push([rx, 0.03, rz]);

    somaCoreParts.push(
      tagSubPart(
        createChamferedPackage({
          width: 0.28,
          depth: 0.22,
          height: 0.046,
          cornerChamfer: 0.02,
          pin1Chamfer: 0.014,
          bevelSize: 0.006,
          bevelThickness: 0.006,
          tx: rx,
          ty: 0.028,
          tz: rz,
        }),
        q.id
      )
    );
    somaShellParts.push(
      tagSubPart(
        createChamferedPackage({
          width: 0.33,
          depth: 0.27,
          height: 0.074,
          cornerChamfer: 0.028,
          pin1Chamfer: 0.018,
          bevelSize: 0.013,
          bevelThickness: 0.012,
          tx: rx,
          ty: 0.034,
          tz: rz,
        }),
        q.id
      )
    );

    const hbmX = q.sx * 0.49;
    for (const zOff of [0.09, 0.27] as const) {
      const hz = q.sz * zOff;
      hbmCoreParts.push(
        tagSubPart(
          createChamferedPackage({
            width: 0.12,
            depth: 0.135,
            height: 0.02,
            cornerChamfer: 0.012,
            bevelSize: 0.004,
            bevelThickness: 0.004,
            tx: hbmX,
            ty: 0.012,
            tz: hz,
          }),
          q.id
        ),
        tagSubPart(
          createChamferedPackage({
            width: 0.082,
            depth: 0.098,
            height: 0.082,
            cornerChamfer: 0.01,
            bevelSize: 0.005,
            bevelThickness: 0.005,
            uvMode: "strata-side",
            tx: hbmX,
            ty: 0.068,
            tz: hz,
          }),
          q.id
        )
      );
      hbmShellParts.push(
        tagSubPart(
          createChamferedPackage({
            width: 0.118,
            depth: 0.132,
            height: 0.112,
            cornerChamfer: 0.014,
            bevelSize: 0.009,
            bevelThickness: 0.009,
            uvMode: "strata-side",
            tx: hbmX,
            ty: 0.072,
            tz: hz,
          }),
          q.id
        )
      );
    }

    bridges.push({
      x: q.sx * 0.39,
      z: rz,
      width: 0.08,
      depth: 0.07,
      y: 0.014,
      subPartId: q.id,
    });
    banks.push({
      angle: q.bankAngle,
      traceStartR: 0.34,
      couplerEdgeR: 0.56,
      landingR: 1.04,
      lanes: 4,
      subPartId: q.id,
    });
  }

  const somaCoreGeo = mergePartsWithUV(somaCoreParts);
  const somaShellGeo = mergePartsWithUV(somaShellParts);
  const memoryCoreGeo = mergePartsWithUV(hbmCoreParts);
  const memoryShellGeo = mergePartsWithUV(hbmShellParts);

  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks,
    baseY: -0.032,
    dropY: 0.085,
    landingRingSides: 4,
    landingWidth: 1.9,
    landingDepth: 2.14,
  });

  const dendriteBusGeo = mergePartsWithUV([
    busGeo,
    ...createCoplanarSiliconBridges(bridges),
    createVentralDockCollar({ substrateBottomY: -0.068 }),
  ]);

  const smdMatrices = [
    ...createSmdCapacitorRing(0.42, 0.37, 0.012, 10, 4, 2),
    ...createSmdCapacitorRing(0.59, 0.48, -0.015, 10, 6, 1),
  ];
  const bgaMatrices = createBgaBallPerimeter(0.58, 0.46, -0.076, 12, 10);
  const haloPointsGeo = createLocalSynapticHalo(110, 0.58, 1.36, 202);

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
    subModuleCenters,
  };
}
