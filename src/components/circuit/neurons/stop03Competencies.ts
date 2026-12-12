// Stop 03 (Competencies / Education): Cruciform 5-Chiplet UCIe Mesh & EMIB Bridges (5 Sub-Modules)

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
  tagSubPart,
  type BuiltStopNeuronData,
  type CoplanarBridgeSpec,
  type EdgeBusBankSpec,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // Base low-profile octagonal carrier (untagged -1)
  const somaCoreParts = [
    createChamferedPackage({
      width: 1.12,
      depth: 1.12,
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
      height: 0.052,
      sides: 8,
      bevelSize: 0.016,
      bevelThickness: 0.012,
      ty: -0.038,
    }),
  ];

  // Sub-Modules 0..4: Center Crown (0), West (1), East (2), South (3), North (4)
  const chiplets: readonly {
    id: number;
    x: number;
    z: number;
    coreW: number;
    shellW: number;
    coreH: number;
    shellH: number;
    bankAngle?: number;
  }[] = [
    { id: 0, x: 0, z: 0, coreW: 0.24, shellW: 0.29, coreH: 0.068, shellH: 0.098 },
    { id: 1, x: -0.34, z: 0, coreW: 0.2, shellW: 0.25, coreH: 0.044, shellH: 0.068, bankAngle: -Math.PI / 2 },
    { id: 2, x: 0.34, z: 0, coreW: 0.2, shellW: 0.25, coreH: 0.044, shellH: 0.068, bankAngle: Math.PI / 2 },
    { id: 3, x: 0, z: 0.34, coreW: 0.2, shellW: 0.25, coreH: 0.044, shellH: 0.068, bankAngle: 0 },
    { id: 4, x: 0, z: -0.34, coreW: 0.2, shellW: 0.25, coreH: 0.044, shellH: 0.068, bankAngle: Math.PI },
  ];

  const subModuleCenters: [number, number, number][] = [];
  const memCoreParts = [];
  const memShellParts = [];
  const emibSpecs: CoplanarBridgeSpec[] = [];
  const banks: EdgeBusBankSpec[] = [];

  for (const c of chiplets) {
    subModuleCenters.push([c.x, c.id === 0 ? 0.05 : 0.03, c.z]);
    somaCoreParts.push(
      tagSubPart(
        createChamferedPackage({
          width: c.coreW,
          depth: c.coreW,
          height: c.coreH,
          cornerChamfer: 0.022,
          pin1Chamfer: 0.015,
          bevelSize: 0.006,
          bevelThickness: 0.006,
          tx: c.x,
          ty: c.coreH * 0.5 - 0.006,
          tz: c.z,
        }),
        c.id
      )
    );
    somaShellParts.push(
      tagSubPart(
        createChamferedPackage({
          width: c.shellW,
          depth: c.shellW,
          height: c.shellH,
          cornerChamfer: 0.028,
          pin1Chamfer: 0.018,
          bevelSize: 0.012,
          bevelThickness: 0.011,
          tx: c.x,
          ty: c.shellH * 0.5 - 0.004,
          tz: c.z,
        }),
        c.id
      )
    );

    if (c.id > 0) {
      const bx = c.x * 0.52;
      const bz = c.z * 0.52;
      const isHoriz = Math.abs(c.x) > 0.1;
      memCoreParts.push(
        tagSubPart(
          createChamferedPackage({
            width: isHoriz ? 0.11 : 0.095,
            depth: isHoriz ? 0.095 : 0.11,
            height: 0.022,
            cornerChamfer: 0.01,
            bevelSize: 0.004,
            bevelThickness: 0.004,
            tx: bx,
            ty: 0.004,
            tz: bz,
          }),
          c.id
        )
      );
      emibSpecs.push({
        x: bx,
        z: bz,
        width: isHoriz ? 0.11 : 0.052,
        depth: isHoriz ? 0.052 : 0.11,
        y: 0.02,
        subPartId: c.id,
      });
    }

    if (c.bankAngle !== undefined) {
      banks.push({
        angle: c.bankAngle,
        traceStartR: 0.42,
        couplerEdgeR: 0.56,
        landingR: 1.04,
        lanes: 4,
        subPartId: c.id,
      });
    }
  }

  // Diagonal corner TSV optical pillars (base -1 framing hardware)
  for (const sx of [-0.39, 0.39] as const) {
    for (const sz of [-0.39, 0.39] as const) {
      memCoreParts.push(createCylindricalPart(0.018, 0.021, 0.11, 14, sx, 0.032, sz));
      memShellParts.push(createCylindricalPart(0.03, 0.034, 0.13, 16, sx, 0.034, sz));
    }
  }

  const somaCoreGeo = mergePartsWithUV(somaCoreParts);
  const somaShellGeo = mergePartsWithUV(somaShellParts);
  const memoryCoreGeo = mergePartsWithUV(memCoreParts);
  const memoryShellGeo = mergePartsWithUV(memShellParts);

  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks,
    baseY: -0.028,
    dropY: 0.085,
    landingRingSides: 8,
  });

  const dendriteBusGeo = mergePartsWithUV([
    busGeo,
    ...createCoplanarSiliconBridges(emibSpecs),
    createVentralDockCollar({ substrateBottomY: -0.064 }),
  ]);

  const smdMatrices = createSmdCapacitorRing(0.47, 0.47, -0.005, 8, 8, 2);
  const bgaMatrices = createBgaBallPerimeter(0.46, 0.46, -0.072, 10, 10);
  const haloPointsGeo = createLocalSynapticHalo(105, 0.56, 1.32, 303);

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
