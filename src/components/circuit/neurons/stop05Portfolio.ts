// Stop 05 (Portfolio): Radial Ray-Tracing Shader SM Ring + Prismatic Lens Core + GDDR7

import { OctahedronGeometry } from "three";
import {
  createArchedJumpers,
  createBgaBallPerimeter,
  createChamferedPackage,
  createHybridSiliconInterconnect,
  createLocalSynapticHalo,
  createPrecisionTorus,
  createSkivedFinArray,
  createSmdCapacitorRing,
  mergePartsWithUV,
  type BuiltStopNeuronData,
} from "./neuronParts";

export function buildStopNeuron(): BuiltStopNeuronData {
  // 1. Soma: 12-Sided Chamfered GPU Carrier + Multi-Ring Prismatic Lens Core + 12 SM Shader Blades
  const prism = new OctahedronGeometry(0.19, 0);
  prism.scale(1.0, 1.15, 1.0);
  prism.translate(0, 0.13, 0);

  const somaParts = [
    createChamferedPackage({
      width: 1.42,
      depth: 1.42,
      height: 0.052,
      sides: 12,
      bevelSize: 0.016,
      bevelThickness: 0.012,
      ty: -0.04,
    }),
    createPrecisionTorus(0.24, 0.016, 0, 0.04, 0),
    createPrecisionTorus(0.51, 0.012, 0, 0.018, 0),
    prism,
  ];

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    somaParts.push(
      createChamferedPackage({
        width: 0.092,
        depth: 0.25,
        height: 0.078,
        cornerChamfer: 0.016,
        bevelSize: 0.008,
        bevelThickness: 0.008,
        tx: Math.sin(a) * 0.39,
        ty: 0.032,
        tz: Math.cos(a) * 0.39,
        ry: a,
      })
    );
  }
  const somaGeo = mergePartsWithUV(somaParts);

  // 2. Memory & Thermal: Outer GDDR7 Ring + Anodized Skived Vapor-Chamber Cooling Fins
  const memParts = [];
  const jumperArcs = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i / 6) * Math.PI * 2;
    const mx = Math.sin(a) * 0.59;
    const mz = Math.cos(a) * 0.59;
    memParts.push(
      createChamferedPackage({
        width: 0.19,
        depth: 0.115,
        height: 0.095,
        cornerChamfer: 0.016,
        bevelSize: 0.007,
        bevelThickness: 0.007,
        uvMode: "strata-side",
        tx: mx,
        ty: 0.035,
        tz: mz,
        ry: a,
      }),
      ...createSkivedFinArray({
        width: 0.14,
        height: 0.085,
        depth: 0.09,
        finCount: 7,
        tx: Math.sin(a + Math.PI / 6) * 0.57,
        ty: 0.032,
        tz: Math.cos(a + Math.PI / 6) * 0.57,
        ry: a + Math.PI / 6,
      })
    );
    jumperArcs.push({
      from: [Math.sin(a) * 0.51, 0.04, Math.cos(a) * 0.51] as [number, number, number],
      to: [Math.sin(a) * 0.34, 0.05, Math.cos(a) * 0.34] as [number, number, number],
      archH: 0.04,
      radius: 0.006,
    });
  }
  memParts.push(...createArchedJumpers(jumperArcs));
  const memoryGeo = mergePartsWithUV(memParts);

  // 3. 12-Fold Radial Hybrid PCB-to-Optical Bus
  const dendriteGeo = createHybridSiliconInterconnect({
    ports: 12,
    innerR: 0.62,
    outerR: 1.18,
    baseY: -0.028,
    seedOffset: 505,
    strandsPerPort: 2,
    spreadY: 0.12,
  });

  const smdMatrices = createSmdCapacitorRing(0.46, 0.46, -0.004, 7, 7, 2);
  const bgaMatrices = createBgaBallPerimeter(0.5, 0.5, -0.074, 10, 10);
  const haloPointsGeo = createLocalSynapticHalo(115, 0.62, 1.42, 505);

  return {
    textureFamily: "rt-vcache",
    somaGeo,
    memoryGeo,
    dendriteGeo,
    smdMatrices,
    bgaMatrices,
    haloPointsGeo,
  };
}
