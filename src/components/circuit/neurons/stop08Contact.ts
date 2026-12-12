// Stop 08 (Contact): 1.6T OSFP-XD Coherent Optical Transceiver + Laminar Spinal Uplink

import { CatmullRomCurve3, CylinderGeometry, Quaternion, Vector3 } from "three";
import {
  buildTaperedTube,
  createBgaBallPerimeter,
  createChamferedPackage,
  createCylindricalPart,
  createEdgeBusManifold,
  createLocalSynapticHalo,
  createSkivedFinArray,
  createSmdCapacitorRing,
  createVentralDockCollar,
  mergePartsWithUV,
  remapUvBand,
  setConstantUv,
  type BuiltStopNeuronData,
} from "./neuronParts";

const AXIS_UP = new Vector3(0, 1, 0);
const ORIENT_QUAT = new Quaternion();

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Nested Jewel Soma: Inset Coherent DSP Core + Heatsink Crown inside Crystal OSFP-XD Shroud
  const somaCoreGeo = mergePartsWithUV([
    createChamferedPackage({
      width: 0.8,
      depth: 0.64,
      height: 0.036,
      cornerChamfer: 0.055,
      pin1Chamfer: 0.028,
      bevelSize: 0.01,
      bevelThickness: 0.008,
      ty: -0.04,
    }),
    createChamferedPackage({
      width: 0.64,
      depth: 0.48,
      height: 0.124,
      cornerChamfer: 0.034,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      ty: 0.054,
    }),
    ...createSkivedFinArray({
      width: 0.62,
      height: 0.065,
      depth: 0.46,
      finCount: 12,
      ty: 0.168,
    }),
  ]);

  const somaShellGeo = mergePartsWithUV([
    createChamferedPackage({
      width: 0.88,
      depth: 0.72,
      height: 0.064,
      cornerChamfer: 0.06,
      pin1Chamfer: 0.03,
      bevelSize: 0.016,
      bevelThickness: 0.014,
      ty: -0.038,
    }),
    createChamferedPackage({
      width: 0.74,
      depth: 0.58,
      height: 0.165,
      cornerChamfer: 0.045,
      bevelSize: 0.018,
      bevelThickness: 0.016,
      ty: 0.06,
    }),
  ]);

  // 2. Optics: 8 Recessed Collimated DWDM Laser Barrels (Core Diodes + Crystal Lens Sleeves)
  const coreOptics = [];
  const shellOptics = [];
  for (let i = 0; i < 4; i++) {
    const px = -0.21 + i * 0.14;
    coreOptics.push(
      createCylindricalPart(0.02, 0.024, 0.19, 16, px, 0.075, 0.34, Math.PI / 2),
      createCylindricalPart(0.02, 0.024, 0.19, 16, px, 0.005, 0.34, Math.PI / 2)
    );
    shellOptics.push(
      createCylindricalPart(0.034, 0.04, 0.22, 20, px, 0.075, 0.34, Math.PI / 2),
      createCylindricalPart(0.034, 0.04, 0.22, 20, px, 0.005, 0.34, Math.PI / 2)
    );
  }
  const memoryCoreGeo = mergePartsWithUV(coreOptics);
  const memoryShellGeo = mergePartsWithUV(shellOptics);

  // 3. E/W Electrical Host Manifolds + Deterministic 5-Strand Laminar +Z Spinal Uplink
  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks: [
      { angle: -Math.PI / 2, traceStartR: 0.28, couplerEdgeR: 0.44, landingR: 0.88, lanes: 4 },
      { angle: Math.PI / 2, traceStartR: 0.28, couplerEdgeR: 0.44, landingR: 0.88, lanes: 4 },
    ],
    baseY: -0.026,
    dropY: 0.08,
    includeLandingRing: false,
  });

  const busParts = [
    busGeo,
    createVentralDockCollar({ substrateBottomY: -0.068 }),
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
  ];
  const ribbonParts = [ribbonGeo];

  // 5 equidistant parallel laminar ribbons exiting +Z ferrule down to spinal termination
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
      buildTaperedTube(curve, 26, 6, 0.0032, 0.0022, 0.0, 1.0, 0.58, 0.96)
    );
    ribbonParts.push(
      buildTaperedTube(curve, 26, 10, 0.0085, 0.0052, 0.0, 1.0, 0.58, 0.96)
    );

    const midPos = curve.getPointAt(0.5);
    const midTan = curve.getTangentAt(0.5).normalize();
    ORIENT_QUAT.setFromUnitVectors(AXIS_UP, midTan);
    const collar = new CylinderGeometry(0.009, 0.009, 0.016, 10);
    collar.applyQuaternion(ORIENT_QUAT);
    collar.translate(midPos.x, midPos.y, midPos.z);
    busParts.push(setConstantUv(collar, 0.5, 0.41));
  }

  const dendriteBusGeo = mergePartsWithUV(busParts);
  const dendriteRibbonGeo = mergePartsWithUV(ribbonParts);

  const smdMatrices = createSmdCapacitorRing(0.4, 0.33, -0.006, 7, 5, 2);
  const bgaMatrices = createBgaBallPerimeter(0.38, 0.3, -0.074, 8, 7);
  const haloPointsGeo = createLocalSynapticHalo(110, 0.48, 1.25, 808);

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
  };
}
