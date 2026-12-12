// Stop 08 (Contact): 1.6T OSFP-XD Coherent Optical Transceiver + Braided Fiber Trunk

import { CatmullRomCurve3, Vector3 } from "three";
import {
  buildTaperedTube,
  createBgaBallPerimeter,
  createChamferedPackage,
  createCylindricalPart,
  createHybridSiliconInterconnect,
  createLocalSynapticHalo,
  createSkivedFinArray,
  createSmdCapacitorRing,
  mergePartsWithUV,
  type BuiltStopNeuronData,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Soma: OSFP-XD Coherent Photonic Chassis + 14-Blade Skived Anodized Heatsink Crown
  const somaGeo = mergePartsWithUV([
    createChamferedPackage({
      width: 0.88,
      depth: 0.72,
      height: 0.052,
      cornerChamfer: 0.06,
      pin1Chamfer: 0.03,
      bevelSize: 0.014,
      bevelThickness: 0.012,
      ty: -0.04,
    }),
    createChamferedPackage({
      width: 0.74,
      depth: 0.58,
      height: 0.16,
      cornerChamfer: 0.04,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      ty: 0.06,
    }),
    ...createSkivedFinArray({
      width: 0.62,
      height: 0.065,
      depth: 0.46,
      finCount: 12,
      ty: 0.168,
    }),
  ]);

  // 2. Optics: 8 Smooth 20-Segment Recessed Collimated DWDM Laser Lens Barrels
  const opticsParts = [];
  for (let i = 0; i < 4; i++) {
    const px = -0.21 + i * 0.14;
    opticsParts.push(
      createCylindricalPart(0.032, 0.038, 0.22, 20, px, 0.075, 0.34, Math.PI / 2),
      createCylindricalPart(0.032, 0.038, 0.22, 20, px, 0.005, 0.34, Math.PI / 2)
    );
  }
  const memoryGeo = mergePartsWithUV(opticsParts);

  // 3. Coaxial Multi-Strand Fiber-Optic Spinal Uplink + Hybrid Peripheral Bus
  const radialArbor = createHybridSiliconInterconnect({
    ports: 6,
    innerR: 0.42,
    outerR: 0.92,
    baseY: -0.026,
    seedOffset: 808,
    strandsPerPort: 2,
    spreadY: 0.1,
  });

  const trunkStrands = [radialArbor];
  for (let s = 0; s < 5; s++) {
    const angle = (s / 5) * Math.PI * 2;
    const ox = Math.cos(angle) * 0.055;
    const oz = Math.sin(angle) * 0.055;
    const curve = new CatmullRomCurve3(
      [
        new Vector3(ox, -0.04, 0.06 + oz),
        new Vector3(ox * 1.25 + Math.sin(angle) * 0.025, -0.34, 0.16 + oz),
        new Vector3(ox * 1.05, -0.68, 0.28 + oz * 0.8),
        new Vector3(ox * 0.85, -0.98, 0.34 + oz * 0.6),
      ],
      false,
      "centripetal",
      0.5
    );
    trunkStrands.push(
      buildTaperedTube(curve, 28, 12, 0.011, 0.0055, 0.0, 1.0, 0.58, 0.96)
    );
  }
  const dendriteGeo = mergePartsWithUV(trunkStrands);

  const smdMatrices = createSmdCapacitorRing(0.4, 0.33, -0.006, 7, 5, 2);
  const bgaMatrices = createBgaBallPerimeter(0.38, 0.3, -0.074, 8, 7);
  const haloPointsGeo = createLocalSynapticHalo(110, 0.48, 1.25, 808);

  return {
    textureFamily: "photonic-switch",
    somaGeo,
    memoryGeo,
    dendriteGeo,
    smdMatrices,
    bgaMatrices,
    haloPointsGeo,
  };
}
