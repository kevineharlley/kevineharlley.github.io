// Stop 01 (About): Co-Packaged Optical Crossbar & Silicon-Photonics Router

import { OctahedronGeometry } from "three";
import {
  createArchedJumpers,
  createBgaBallPerimeter,
  createChamferedPackage,
  createCylindricalPart,
  createHybridSiliconInterconnect,
  createLocalSynapticHalo,
  createPrecisionTorus,
  createSmdCapacitorRing,
  mergePartsWithUV,
  type BuiltStopNeuronData,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Soma: Octagonal Multi-Tier Silicon-Photonics Interposer + Faceted Crossbar Crystal
  const crystal = new OctahedronGeometry(0.21, 0);
  crystal.scale(1.18, 0.72, 1.18);
  crystal.translate(0, 0.14, 0);

  const somaGeo = mergePartsWithUV([
    createChamferedPackage({
      width: 1.18,
      depth: 1.18,
      height: 0.055,
      sides: 8,
      bevelSize: 0.016,
      bevelThickness: 0.014,
      ty: -0.04,
    }),
    createChamferedPackage({
      width: 0.62,
      depth: 0.62,
      height: 0.05,
      cornerChamfer: 0.09,
      pin1Chamfer: 0.04,
      bevelSize: 0.012,
      bevelThickness: 0.01,
      ty: 0.018,
      ry: Math.PI / 4,
    }),
    createPrecisionTorus(0.32, 0.016, 0, 0.06, 0),
    createPrecisionTorus(0.22, 0.011, 0, 0.075, 0),
    crystal,
  ]);

  // 2. Optics: 4 Cardinal Silicon-Photonics Couplers + Collimated Micro-Lenses + Ribbon Jumpers
  const memoryParts = [
    createChamferedPackage({ width: 0.16, depth: 0.28, height: 0.085, tx: 0.44, ty: 0.03, tz: 0 }),
    createChamferedPackage({ width: 0.16, depth: 0.28, height: 0.085, tx: -0.44, ty: 0.03, tz: 0 }),
    createChamferedPackage({ width: 0.28, depth: 0.16, height: 0.085, tx: 0, ty: 0.03, tz: 0.44 }),
    createChamferedPackage({ width: 0.28, depth: 0.16, height: 0.085, tx: 0, ty: 0.03, tz: -0.44 }),
  ];

  for (const sign of [-1, 1] as const) {
    for (const off of [-0.065, 0.065] as const) {
      memoryParts.push(
        createCylindricalPart(0.024, 0.026, 0.08, 16, sign * 0.54, 0.03, off, 0, Math.PI / 2),
        createCylindricalPart(0.024, 0.026, 0.08, 16, off, 0.03, sign * 0.54, Math.PI / 2, 0)
      );
    }
  }
  memoryParts.push(
    ...createArchedJumpers([
      { from: [-0.36, 0.06, 0], to: [-0.18, 0.06, 0], archH: 0.08, radius: 0.008 },
      { from: [0.36, 0.06, 0], to: [0.18, 0.06, 0], archH: 0.08, radius: 0.008 },
      { from: [0, 0.06, -0.36], to: [0, 0.06, -0.18], archH: 0.08, radius: 0.008 },
      { from: [0, 0.06, 0.36], to: [0, 0.06, 0.18], archH: 0.08, radius: 0.008 },
    ])
  );
  const memoryGeo = mergePartsWithUV(memoryParts);

  // 3. Hybrid 45° PCB Differential Traces + Edge Couplers + Slender Optical Ribbons
  const dendriteGeo = createHybridSiliconInterconnect({
    ports: 8,
    innerR: 0.5,
    outerR: 1.06,
    baseY: -0.026,
    seedOffset: 101,
    strandsPerPort: 3,
    spreadY: 0.11,
    rotationOffset: Math.PI / 8,
  });

  const smdMatrices = createSmdCapacitorRing(0.36, 0.36, -0.004, 5, 5, 2);
  const bgaMatrices = createBgaBallPerimeter(0.46, 0.46, -0.078, 9, 9);
  const haloPointsGeo = createLocalSynapticHalo(110, 0.52, 1.32, 101);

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
