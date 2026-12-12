// Stop 08 (Contact): 1.6T OSFP-XD Coherent Transceiver + E/W Wings + +Z Uplink (3 Sub-Modules)

import { CatmullRomCurve3, CylinderGeometry, Quaternion, Vector3 } from "three";
import {
  buildTaperedTube,
  createBgaBallPerimeter,
  createChamferedPackage,
  createCoplanarSiliconBridges,
  createCylindricalPart,
  createEdgeBusManifold,
  createLocalSynapticHalo,
  createSkivedFinArray,
  createSmdCapacitorRing,
  createVentralDockCollar,
  mergePartsWithUV,
  remapUvBand,
  setConstantUv,
  tagSubPart,
  type BuiltStopNeuronData,
} from "./neuronParts";

const AXIS_UP = new Vector3(0, 1, 0);
const ORIENT_QUAT = new Quaternion();

export function buildStopNeuron(): BuiltStopNeuronData {
  // Base low-profile substrate (untagged -1)
  const somaCoreParts = [
    createChamferedPackage({
      width: 0.92,
      depth: 0.68,
      height: 0.036,
      cornerChamfer: 0.055,
      pin1Chamfer: 0.028,
      bevelSize: 0.01,
      bevelThickness: 0.008,
      ty: -0.04,
    }),
  ];
  const somaShellParts = [
    createChamferedPackage({
      width: 0.98,
      depth: 0.74,
      height: 0.052,
      cornerChamfer: 0.06,
      pin1Chamfer: 0.03,
      bevelSize: 0.015,
      bevelThickness: 0.013,
      ty: -0.038,
    }),
  ];

  // Sub-Module 0: Center Coherent DSP Transceiver Core + Heatsink Crown
  somaCoreParts.push(
    tagSubPart(
      createChamferedPackage({
        width: 0.44,
        depth: 0.44,
        height: 0.096,
        cornerChamfer: 0.032,
        bevelSize: 0.008,
        bevelThickness: 0.008,
        ty: 0.042,
      }),
      0
    ),
    ...createSkivedFinArray({
      width: 0.42,
      height: 0.055,
      depth: 0.4,
      finCount: 10,
      ty: 0.132,
    }).map((fin) => tagSubPart(fin, 0))
  );
  somaShellParts.push(
    tagSubPart(
      createChamferedPackage({
        width: 0.52,
        depth: 0.52,
        height: 0.128,
        cornerChamfer: 0.04,
        bevelSize: 0.016,
        bevelThickness: 0.014,
        ty: 0.046,
      }),
      0
    )
  );

  // Sub-Module 1: E/W Host Profile SerDes Wings
  for (const sx of [-0.34, 0.34] as const) {
    somaCoreParts.push(
      tagSubPart(
        createChamferedPackage({
          width: 0.14,
          depth: 0.36,
          height: 0.056,
          cornerChamfer: 0.016,
          bevelSize: 0.006,
          bevelThickness: 0.006,
          tx: sx,
          ty: 0.024,
        }),
        1
      )
    );
    somaShellParts.push(
      tagSubPart(
        createChamferedPackage({
          width: 0.18,
          depth: 0.4,
          height: 0.082,
          cornerChamfer: 0.022,
          bevelSize: 0.012,
          bevelThickness: 0.01,
          tx: sx,
          ty: 0.028,
        }),
        1
      )
    );
  }

  const somaCoreGeo = mergePartsWithUV(somaCoreParts);
  const somaShellGeo = mergePartsWithUV(somaShellParts);

  // Sub-Module 2: +Z 8 Collimated DWDM Laser Lens Barrels + 5-Ribbon Optical Uplink
  const coreOptics = [];
  const shellOptics = [];
  for (let i = 0; i < 4; i++) {
    const px = -0.18 + i * 0.12;
    coreOptics.push(
      tagSubPart(createCylindricalPart(0.02, 0.024, 0.19, 16, px, 0.068, 0.34, Math.PI / 2), 2),
      tagSubPart(createCylindricalPart(0.02, 0.024, 0.19, 16, px, 0.005, 0.34, Math.PI / 2), 2)
    );
    shellOptics.push(
      tagSubPart(createCylindricalPart(0.032, 0.038, 0.22, 20, px, 0.068, 0.34, Math.PI / 2), 2),
      tagSubPart(createCylindricalPart(0.032, 0.038, 0.22, 20, px, 0.005, 0.34, Math.PI / 2), 2)
    );
  }
  const memoryCoreGeo = mergePartsWithUV(coreOptics);
  const memoryShellGeo = mergePartsWithUV(shellOptics);

  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks: [
      { angle: -Math.PI / 2, traceStartR: 0.34, couplerEdgeR: 0.49, landingR: 0.92, lanes: 4, subPartId: 1 },
      { angle: Math.PI / 2, traceStartR: 0.34, couplerEdgeR: 0.49, landingR: 0.92, lanes: 4, subPartId: 1 },
    ],
    baseY: -0.026,
    dropY: 0.08,
    includeLandingRing: false,
  });

  const busParts = [
    busGeo,
    ...createCoplanarSiliconBridges([
      { x: -0.24, z: 0, width: 0.075, depth: 0.14, y: 0.016, subPartId: 1 },
      { x: 0.24, z: 0, width: 0.075, depth: 0.14, y: 0.016, subPartId: 1 },
    ]),
    createVentralDockCollar({ substrateBottomY: -0.066 }),
    tagSubPart(
      remapUvBand(
        createChamferedPackage({
          width: 0.28,
          depth: 0.056,
          height: 0.028,
          cornerChamfer: 0.008,
          bevelSize: 0.003,
          bevelThickness: 0.003,
          tx: 0,
          ty: -0.022,
          tz: 0.38,
        }),
        0.35,
        0.46,
        true
      ),
      2
    ),
  ];
  const ribbonParts = [ribbonGeo];

  for (let s = 0; s < 5; s++) {
    const lx = (s - 2) * 0.042;
    const curve = new CatmullRomCurve3(
      [
        new Vector3(lx, -0.022, 0.408),
        new Vector3(lx, -0.022, 0.56),
        new Vector3(lx * 0.88, -0.44, 0.72),
        new Vector3(lx * 0.72, -0.92, 0.82),
      ],
      false,
      "centripetal",
      0.5
    );
    busParts.push(
      tagSubPart(
        buildTaperedTube(curve, 26, 6, 0.0032, 0.0022, 0.0, 1.0, 0.58, 0.96),
        2
      )
    );
    ribbonParts.push(
      tagSubPart(
        buildTaperedTube(curve, 26, 10, 0.0085, 0.0052, 0.0, 1.0, 0.58, 0.96),
        2
      )
    );

    const midPos = curve.getPointAt(0.5);
    const midTan = curve.getTangentAt(0.5).normalize();
    ORIENT_QUAT.setFromUnitVectors(AXIS_UP, midTan);
    const collar = new CylinderGeometry(0.009, 0.009, 0.016, 10);
    collar.applyQuaternion(ORIENT_QUAT);
    collar.translate(midPos.x, midPos.y, midPos.z);
    busParts.push(tagSubPart(setConstantUv(collar, 0.5, 0.41), 2));
  }

  const dendriteBusGeo = mergePartsWithUV(busParts);
  const dendriteRibbonGeo = mergePartsWithUV(ribbonParts);

  const smdMatrices = createSmdCapacitorRing(0.45, 0.34, -0.006, 7, 5, 2);
  const bgaMatrices = createBgaBallPerimeter(0.42, 0.31, -0.072, 8, 7);
  const haloPointsGeo = createLocalSynapticHalo(100, 0.48, 1.25, 808);

  return {
    textureFamily: "photonic-switch",
    somaCoreGeo,
    somaShellGeo,
    memoryCoreGeo,
    memoryShellGeo,
    dendriteBusGeo,
    dendriteRibbonGeo,
    smdMatrices,
    bgaMatrices,
    haloPointsGeo,
    subModuleCenters: [
      [0, 0.04, 0],
      [0.34, 0.02, 0],
      [0, 0.02, 0.38],
    ],
  };
}
