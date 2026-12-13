// Stop 06 (Contact): Square Notched Ouroboros CPU IHS & Miniature 3D Brain Replica

import {
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Shape,
} from "three";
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
  type EdgeBusBankSpec,
} from "./neuronParts";

/**
 * Sculpted miniature 3D cerebral hemisphere (`sign = -1` Left, `+1` Right) inside the
 * square CPU IHS crystal window — taller organic vault curving smoothly down to the die floor.
 */
function buildMiniBrainHemisphereGeo(sign: -1 | 1): BufferGeometry {
  const segU = 20;
  const segV = 30;
  const zMin = -0.26;
  const zMax = 0.24;
  const xMin = 0.016;
  const xMax = 0.255;
  const baseY = 0.004;

  const evalOuterX = (zNorm: number): number => {
    const arch = Math.pow(Math.max(0, 1 - zNorm * zNorm), 0.46);
    const frontFull =
      1.0 -
      0.08 * zNorm +
      0.14 * Math.exp(-Math.pow((zNorm + 0.04) / 0.46, 2));
    const gyri = 1.0 - 0.03 * Math.pow(Math.abs(Math.sin((zNorm + 1) * 4.5)), 2.5);
    return xMin + (xMax - xMin) * arch * frontFull * gyri;
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const tv = iv / segV;
    const z = zMin + (zMax - zMin) * tv;
    const zNorm = (z - (zMin + zMax) * 0.5) / ((zMax - zMin) * 0.5);
    const outerX = evalOuterX(zNorm);

    for (let iu = 0; iu <= segU; iu++) {
      const tu = iu / segU;
      const absX = xMin + (outerX - xMin) * tu;
      const x = sign * absX;

      const latArch = Math.sin(tu * Math.PI);
      const longArch = Math.pow(Math.max(0, 1 - zNorm * zNorm), 0.48);
      const crownHeight =
        0.105 * longArch * Math.pow(Math.max(0, latArch), 0.45);

      const centralGroove = Math.exp(-Math.pow((z + 0.03 - absX * 0.22) / 0.034, 2));
      const occipGroove = Math.exp(-Math.pow((z - 0.12 + absX * 0.14) / 0.034, 2));
      const gyralWave = 0.5 + 0.5 * Math.sin(absX * 30.0 + z * 20.0);
      const sculpt =
        (0.01 * gyralWave - 0.016 * Math.max(centralGroove, occipGroove)) *
        Math.pow(Math.max(0, latArch), 0.8);

      const y = baseY + Math.max(0.002, crownHeight + sculpt);
      positions.push(x, y, z);
      uvs.push(0.5 + x / 0.84, 0.5 - z / 0.84);
    }
  }

  const stride = segU + 1;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      if (sign > 0) {
        indices.push(a, c, b);
        indices.push(b, c, d);
      } else {
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return tagSubPart(geo, 0);
}

/**
 * Square metallic CPU Integrated Heat Spreader (IHS) with signature cardinal alignment
 * notches and an open square central window framing the clear crystal lid & miniature brain.
 */
function buildNotchedSquareCpuIhsGeo(): BufferGeometry {
  const h = 0.53; // 1.06 x 1.06 outer IHS width
  const c = 0.065;
  const nw = 0.11;
  const nd = 0.055;
  const nb = 0.018;

  const outer = new Shape();
  outer.moveTo(-h + c, -h);
  outer.lineTo(-nw - nb, -h);
  outer.lineTo(-nw, -h + nd);
  outer.lineTo(nw, -h + nd);
  outer.lineTo(nw + nb, -h);
  outer.lineTo(h - c, -h);
  outer.lineTo(h, -h + c);
  outer.lineTo(h, -nw - nb);
  outer.lineTo(h - nd, -nw);
  outer.lineTo(h - nd, nw);
  outer.lineTo(h, nw + nb);
  outer.lineTo(h, h - c);
  outer.lineTo(h - c, h);
  outer.lineTo(nw + nb, h);
  outer.lineTo(nw, h - nd);
  outer.lineTo(-nw, h - nd);
  outer.lineTo(-nw - nb, h);
  outer.lineTo(-h + c, h);
  outer.lineTo(-h, h - c);
  outer.lineTo(-h, nw + nb);
  outer.lineTo(-h + nd, nw);
  outer.lineTo(-h + nd, -nw);
  outer.lineTo(-h, -nw - nb);
  outer.lineTo(-h, -h + c);
  outer.closePath();

  // Inner square cutout (CW winding) for central crystal viewport
  const ih = 0.34;
  const ic = 0.038;
  const hole = new Shape();
  hole.moveTo(-ih + ic, -ih);
  hole.lineTo(-ih, -ih + ic);
  hole.lineTo(-ih, ih - ic);
  hole.lineTo(-ih + ic, ih);
  hole.lineTo(ih - ic, ih);
  hole.lineTo(ih, ih - ic);
  hole.lineTo(ih, -ih + ic);
  hole.lineTo(ih - ic, -ih);
  hole.closePath();
  outer.holes.push(hole);

  const depth = 0.048;
  const raw = new ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.01,
    bevelThickness: 0.008,
    bevelSegments: 3,
    curveSegments: 4,
  });
  raw.rotateX(-Math.PI / 2);
  raw.translate(0, 0.026 - depth * 0.5, 0);

  const geo = raw.toNonIndexed();
  raw.dispose();

  const posAttr = geo.getAttribute("position");
  const uvs = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    uvs[i * 2] = (posAttr.getX(i) + 0.56) / 1.12;
    uvs[i * 2 + 1] = (posAttr.getZ(i) + 0.56) / 1.12;
  }
  geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return tagSubPart(geo, 2);
}

export function buildStopNeuron(): BuiltStopNeuronData {
  // Compact square CPU substrate & die cavity floor (zero oversized socket shell or vertical antennae)
  const somaCoreParts = [
    createChamferedPackage({
      width: 1.32,
      depth: 1.32,
      height: 0.036,
      cornerChamfer: 0.055,
      pin1Chamfer: 0.085,
      bevelSize: 0.01,
      bevelThickness: 0.009,
      ty: -0.042,
    }),
    createChamferedPackage({
      width: 0.78,
      depth: 0.78,
      height: 0.02,
      cornerChamfer: 0.04,
      bevelSize: 0.006,
      bevelThickness: 0.005,
      ty: -0.01,
    }),
    // Signature notched square metallic CPU IHS frame surrounding the central brain cavity
    buildNotchedSquareCpuIhsGeo(),
  ];

  // Sub-Module 0: Miniature sculpted 3D Brain Replica inside CPU die cavity
  somaCoreParts.push(
    buildMiniBrainHemisphereGeo(-1),
    buildMiniBrainHemisphereGeo(1),
    tagSubPart(
      createChamferedPackage({
        width: 0.22,
        depth: 0.09,
        height: 0.032,
        cornerChamfer: 0.038,
        bevelSize: 0.007,
        bevelThickness: 0.006,
        tz: 0.2,
        ty: 0.016,
      }),
      0
    )
  );

  // Single clean square crystal viewport lid fitted into the notched CPU IHS cutout
  const somaShellParts = [
    tagSubPart(
      createChamferedPackage({
        width: 0.7,
        depth: 0.7,
        height: 0.092,
        cornerChamfer: 0.04,
        bevelSize: 0.012,
        bevelThickness: 0.01,
        ty: 0.048,
      }),
      0
    ),
  ];

  // Sub-Module 1: Compact anodized perimeter LGA socket frame & NW Pin-1 gold fiducial
  const memoryCoreParts = [
    tagSubPart(
      createChamferedPackage({
        width: 0.065,
        depth: 1.24,
        height: 0.042,
        cornerChamfer: 0.012,
        bevelSize: 0.006,
        bevelThickness: 0.005,
        tx: -0.7,
        ty: -0.018,
      }),
      1
    ),
    tagSubPart(
      createChamferedPackage({
        width: 0.065,
        depth: 1.24,
        height: 0.042,
        cornerChamfer: 0.012,
        bevelSize: 0.006,
        bevelThickness: 0.005,
        tx: 0.7,
        ty: -0.018,
      }),
      1
    ),
    tagSubPart(
      createChamferedPackage({
        width: 1.24,
        depth: 0.065,
        height: 0.038,
        cornerChamfer: 0.012,
        bevelSize: 0.006,
        bevelThickness: 0.005,
        tz: -0.7,
        ty: -0.02,
      }),
      1
    ),
    tagSubPart(
      createChamferedPackage({
        width: 1.24,
        depth: 0.065,
        height: 0.038,
        cornerChamfer: 0.012,
        bevelSize: 0.006,
        bevelThickness: 0.005,
        tz: 0.7,
        ty: -0.02,
      }),
      1
    ),
    tagSubPart(
      createChamferedPackage({
        width: 0.082,
        depth: 0.082,
        height: 0.024,
        sides: 3,
        bevelSize: 0.004,
        bevelThickness: 0.004,
        tx: -0.56,
        ty: -0.006,
        tz: -0.56,
        ry: -Math.PI / 4,
      }),
      1
    ),
  ];

  const somaCoreGeo = mergePartsWithUV(somaCoreParts);
  const somaShellGeo = mergePartsWithUV(somaShellParts);
  const memoryCoreGeo = mergePartsWithUV(memoryCoreParts);

  // 4 clean cardinal on-substrate edge banks
  const radialBanks: EdgeBusBankSpec[] = [];
  for (let k = 0; k < 4; k++) {
    radialBanks.push({
      angle: (k / 4) * Math.PI * 2,
      traceStartR: 0.48,
      couplerEdgeR: 0.62,
      lanes: 4,
      subPartId: 1,
    });
  }

  const { busGeo, ribbonGeo } = createEdgeBusManifold({
    banks: radialBanks,
    baseY: -0.028,
  });

  // Delicate copper corpus-callosum micro-bridges across the miniature brain midline
  const callosalMicroBridges = createCoplanarSiliconBridges([
    { x: 0, z: -0.1, width: 0.055, depth: 0.02, y: 0.046, height: 0.008, subPartId: 0 },
    { x: 0, z: -0.03, width: 0.055, depth: 0.02, y: 0.052, height: 0.008, subPartId: 0 },
    { x: 0, z: 0.04, width: 0.055, depth: 0.02, y: 0.05, height: 0.008, subPartId: 0 },
    { x: 0, z: 0.11, width: 0.055, depth: 0.02, y: 0.042, height: 0.008, subPartId: 0 },
  ]);

  const dendriteBusGeo = mergePartsWithUV([
    busGeo,
    ...callosalMicroBridges,
    createVentralDockCollar({ substrateBottomY: -0.068 }),
  ]);
  const dendriteRibbonGeo = ribbonGeo;

  const smdMatrices = createSmdCapacitorRing(0.56, 0.56, -0.018, 8, 8, 1);
  const bgaMatrices = createBgaBallPerimeter(0.58, 0.58, -0.068, 10, 10);
  const haloPointsGeo = createLocalSynapticHalo(26, 0.54, 0.82, 808);

  return {
    textureFamily: "ouroboros-cpu",
    somaCoreGeo,
    somaShellGeo,
    memoryCoreGeo,
    memoryShellGeo: null,
    dendriteBusGeo,
    dendriteRibbonGeo,
    smdMatrices,
    bgaMatrices,
    haloPointsGeo,
    subModuleCenters: [
      [0, 0.06, 0],
      [0.68, -0.02, 0],
      [0, 0.04, -0.46],
    ],
  };
}
