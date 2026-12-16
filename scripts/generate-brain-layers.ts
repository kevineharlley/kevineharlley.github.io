// ── Cyber-Brain v2 & `nano-banana-parallax` RGBA Slicing + Lithography Pipeline ─
// Runnable via `pnpm generate:brain` (`node --experimental-strip-types scripts/generate-brain-layers.ts`).
//
// Pipeline:
//   1. Idempotently converts `scripts/assets/cyber-cortex-source.jpg` -> compact `<120 KB`
//      `scripts/assets/cyber-cortex-source.webp` (removing the `.jpg` source).
//   2. Auto-detects the non-black Cyber-Brain bounding box (`max(R,G,B) > 16`), warps it 1:1
//      into `brainContours.ts`'s `1024×1024` UV coordinate frame, and alpha-mattes it against
//      the 10 scalloped cortical + brainstem die polygons (zero background fringe).
//   3. Extracts & synthesizes:
//      • `public/brain/cyber-cortex-albedo.webp` (<95 KB RGBA)
//      • `public/brain/cortical-masks.webp` (<105 KB RGB: R=arteries, G=split interposer+twin rails, B=pinpoint sparks+diamond core)
//      • `public/brain/cortical-normal.webp` (<90 KB RGB multi-scale Sobel normal map)
//      • `public/brain/cloud-canopy.webp` (<75 KB RGBA split-hemisphere gossamer gyri filaments)
//      • `public/brain/hero-fallback.avif` & `.webp` (<55 KB each, 3/4 lateral Cyber-Brain fallback)
//      • `public/images/projects/brain_silicon_hero.webp` (800×500 project card)

import { access, mkdir, readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Background, GoogleGenAI } from "@google/genai";
import sharp from "sharp";
import { generateNeuronTextures } from "./generate-neuron-textures.ts";
import {
  ARTERY_PATHS,
  BRAIN_HALF_EXTENT,
  BRAIN_MACRO_SCALE,
  BRAIN_WORLD_SPAN,
  CHIPLET_CONTOURS,
  CORE_SADDLE_Y,
  GYRI_CLOUD_NODES,
  HERO_BASE_YAW,
  HERO_FOV_DEG,
  HERO_REF_DIST,
  INTERPOSER_CONTOURS,
  TSV_PADS,
  buildArmorMeshData,
  buildCerebellumMeshData,
  buildHemisphereMeshData,
  buildInternalNeuralArborMeshData,
  buildThalamusGemMeshData,
  buildVentralLightStringsMeshData,
  centralSulcusY,
  contourToSvgPath,
  evalSulcusDepth,
  occipitalSulcusY,
  planarToPixel,
  sylvianSulcusX,
  type Point2D,
} from "../src/components/circuit/brainContours.ts";

const scriptFilename = fileURLToPath(import.meta.url);
const scriptDirname = path.dirname(scriptFilename);
const ROOT_DIR = path.resolve(scriptDirname, "..");
const ASSETS_DIR = path.join(scriptDirname, "assets");
const SOURCE_JPG_PATH = path.join(ASSETS_DIR, "cyber-cortex-source.jpg");
const SOURCE_WEBP_PATH = path.join(ASSETS_DIR, "cyber-cortex-source.webp");
const HERO_CARD_SOURCE_PATH = path.join(ASSETS_DIR, "brain-hero-card-source.webp");
const BRAIN_OUT_DIR = path.join(ROOT_DIR, "public", "brain");
const PROJECTS_OUT_DIR = path.join(ROOT_DIR, "public", "images", "projects");

const MAP_SIZE = 1024;

async function fileExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

// ── Compute Exact Target Pixel Bounding Box of All 10 Chiplets ─────────────

function getContourPixelBounds(size = MAP_SIZE): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
  let minX = size;
  let maxX = 0;
  let minY = size;
  let maxY = 0;
  for (const chiplet of CHIPLET_CONTOURS) {
    for (const [sx, sy] of chiplet.contour.points) {
      const [px, py] = planarToPixel(sx, sy, size);
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
  }
  const left = Math.max(0, Math.floor(minX));
  const top = Math.max(0, Math.floor(minY));
  const right = Math.min(size, Math.ceil(maxX));
  const bottom = Math.min(size, Math.ceil(maxY));
  return { left, top, width: right - left, height: bottom - top };
}

// ── Idempotent Nano Banana Source Plate Ingestion & UV Registration ────────

async function loadRegisteredCyberBrainSource(size = MAP_SIZE): Promise<{
  rgba: Buffer;
  traceSignal: Float32Array;
  gyriLuminance: Float32Array;
}> {
  await mkdir(ASSETS_DIR, { recursive: true });

  if (await fileExists(SOURCE_JPG_PATH)) {
    console.log("[generate:brain] Converting staged cyber-cortex-source.jpg -> compact WebP...");
    await sharp(SOURCE_JPG_PATH)
      .webp({ quality: 78, effort: 6 })
      .toFile(SOURCE_WEBP_PATH);
    await unlink(SOURCE_JPG_PATH);
  }

  // Build exact 10-chiplet alpha silhouette mask (open midline fissure + scalloped edges + brainstem)
  const matteSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" fill="#000000" />
    ${CHIPLET_CONTOURS.map((c) => `<path d="${contourToSvgPath(c.contour, size)}" fill="#ffffff" />`).join("\n    ")}
  </svg>`;

  const matteAlpha = await sharp(Buffer.from(matteSvg))
    .resize(size, size)
    .greyscale()
    .blur(0.65)
    .raw()
    .toBuffer();

  // Interior soft distance falloff to strip outer-rim bright halo artifacts along contours
  const innerFalloff = await sharp(Buffer.from(matteSvg))
    .resize(size, size)
    .greyscale()
    .blur(7.5)
    .raw()
    .toBuffer();

  const rgba = Buffer.alloc(size * size * 4);
  const traceSignal = new Float32Array(size * size);
  const gyriLuminance = new Float32Array(size * size);

  if (await fileExists(SOURCE_WEBP_PATH)) {
    const { data, info } = await sharp(SOURCE_WEBP_PATH)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const sw = info.width;
    const sh = info.height;
    let minX = sw;
    let maxX = 0;
    let minY = sh;
    let maxY = 0;

    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const idx = (y * sw + x) * 3;
        const m = Math.max(data[idx], data[idx + 1], data[idx + 2]);
        if (m > 16) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const cropW = Math.max(1, maxX - minX + 1);
    const cropH = Math.max(1, maxY - minY + 1);
    const targetBounds = getContourPixelBounds(size);

    // Resize cropped brain directly onto brainContours' exact UV bounding box
    const warpedCrop = await sharp(SOURCE_WEBP_PATH)
      .extract({ left: minX, top: minY, width: cropW, height: cropH })
      .resize(targetBounds.width, targetBounds.height, { fit: "fill", kernel: "lanczos3" })
      .removeAlpha()
      .raw()
      .toBuffer();

    const fullRgb = Buffer.alloc(size * size * 3);
    for (let y = 0; y < targetBounds.height; y++) {
      const dstY = targetBounds.top + y;
      if (dstY < 0 || dstY >= size) continue;
      for (let x = 0; x < targetBounds.width; x++) {
        const dstX = targetBounds.left + x;
        if (dstX < 0 || dstX >= size) continue;
        const srcIdx = (y * targetBounds.width + x) * 3;
        const dstIdx = (dstY * size + dstX) * 3;
        fullRgb[dstIdx] = warpedCrop[srcIdx];
        fullRgb[dstIdx + 1] = warpedCrop[srcIdx + 1];
        fullRgb[dstIdx + 2] = warpedCrop[srcIdx + 2];
      }
    }

    for (let i = 0; i < size * size; i++) {
      const r = fullRgb[i * 3];
      const g = fullRgb[i * 3 + 1];
      const b = fullRgb[i * 3 + 2];
      // Deepen gyri into wet-gloss Black Opal with subtle dark Tyrian obsidian sheen (zero navy)
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const polyA = matteAlpha[i] / 255;
      const chroma = (maxC - minC) / 255;

      // De-fringe outer background black pixels & attenuate perimeter bright spots along contour edges
      const rimSoftGate = Math.max(0.28, Math.min(1, (innerFalloff[i] / 255 - 0.45) / 0.45));
      const lumGate = Math.max(0, Math.min(1, (maxC - 8) / 22));
      const innerSolid = polyA > 0.85 ? Math.max(lumGate, 0.94) : lumGate;
      const finalAlpha = Math.round(polyA * innerSolid * 255);

      const sx = ((i % size) / size) * BRAIN_WORLD_SPAN - BRAIN_HALF_EXTENT;
      const sy = BRAIN_HALF_EXTENT - (Math.floor(i / size) / size) * BRAIN_WORLD_SPAN;
      const sulcusMod = 1.0 - 0.34 * evalSulcusDepth(sx, sy);

      const glossTone = Math.pow(Math.min(1, lum * 1.18), 1.24) * rimSoftGate * sulcusMod;
      const isTracePixel = chroma > 0.18;
      rgba[i * 4] = isTracePixel ? Math.round(r * rimSoftGate) : Math.round(glossTone * 218);
      rgba[i * 4 + 1] = isTracePixel ? Math.round(g * rimSoftGate) : Math.round(glossTone * 206);
      rgba[i * 4 + 2] = isTracePixel ? Math.round(b * rimSoftGate) : Math.round(glossTone * 234);
      rgba[i * 4 + 3] = finalAlpha;

      gyriLuminance[i] = lum * polyA * rimSoftGate * sulcusMod;
      traceSignal[i] = Math.min(1, Math.max(0, (chroma * 1.45 + Math.max(0, lum - 0.52) * 0.9) * polyA * rimSoftGate));
    }
  } else {
    // Fallback procedural dark-obsidian gyri relief if source WebP is absent
    for (let y = 0; y < size; y++) {
      const sy = BRAIN_HALF_EXTENT - (y / size) * BRAIN_WORLD_SPAN;
      for (let x = 0; x < size; x++) {
        const sx = (x / size) * BRAIN_WORLD_SPAN - BRAIN_HALF_EXTENT;
        const i = y * size + x;
        const polyA = matteAlpha[i] / 255;
        const sulcusMod = 1.0 - 0.42 * evalSulcusDepth(sx, sy);
        const fold = 0.5 + 0.5 * Math.sin(Math.hypot(sx, sy) * 5.4 + Math.atan2(sy, Math.abs(sx) + 0.1) * 4.0);
        const shade = Math.round((14 + fold * 42) * polyA * sulcusMod);
        rgba[i * 4] = shade;
        rgba[i * 4 + 1] = Math.round(shade * 1.08);
        rgba[i * 4 + 2] = Math.round(shade * 1.22);
        rgba[i * 4 + 3] = Math.round(polyA * 255);
        gyriLuminance[i] = (shade / 255) * polyA;
      }
    }
  }

  return { rgba, traceSignal, gyriLuminance };
}

// ── Channel R: Organic Outer Gyri Morphing into Multi-Weight 45° PCB Arteries ─

function buildCorticalChannelRSvg(size = MAP_SIZE): string {
  const clipDefs = CHIPLET_CONTOURS.map(
    (c) => `<clipPath id="clip-${c.id}"><path d="${contourToSvgPath(c.contour, size)}" /></clipPath>`
  ).join("\n    ");

  // Organic outer gyral sulcus curves (`radial > 0.54`) morphing inward into 45° arteries
  const outerGyriArcs: string[] = [];
  for (let band = 0; band < 28; band++) {
    const a0 = (band / 28) * Math.PI * 2;
    const pts: Point2D[] = [];
    for (let s = 0; s <= 18; s++) {
      const t = s / 18;
      const r = 1.85 + t * 1.75;
      const a = a0 + Math.sin(t * Math.PI * 2.5 + band) * 0.16;
      const sx = Math.cos(a) * r * 0.94;
      const sy = 0.15 + Math.sin(a) * r;
      pts.push(planarToPixel(sx, sy, size));
    }
    const d = pts.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
    outerGyriArcs.push(
      `<path d="${d}" fill="none" stroke="#9e9e9e" stroke-width="1.35" stroke-linecap="round" opacity="0.58" />`
    );
  }

  // Striated cerebellar folia ridges inside tucked `cerebellum`
  const cerebellarFolia: string[] = [];
  for (let f = 0; f < 7; f++) {
    const sy = -2.48 - f * 0.115;
    for (const sign of [1, -1] as const) {
      const p1 = planarToPixel(sign * 0.16, sy, size);
      const pMid = planarToPixel(sign * 0.78, sy - 0.05, size);
      const p2 = planarToPixel(sign * (1.36 - f * 0.09), sy - 0.02, size);
      cerebellarFolia.push(
        `<path d="M ${p1[0].toFixed(1)} ${p1[1].toFixed(1)} Q ${pMid[0].toFixed(1)} ${pMid[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}" fill="none" stroke="#d0d0d0" stroke-width="1.35" />`
      );
    }
  }

  // Valley-hugging major anatomical sulcal veins (Central, Parieto-occipital, Sylvian)
  const sulcalVeins: string[] = [];
  for (const sign of [-1, 1] as const) {
    const cPts: string[] = [];
    const oPts: string[] = [];
    for (let i = 0; i <= 12; i++) {
      const sxC = sign * (0.42 + (i / 12) * 2.20);
      const [pxC, pyC] = planarToPixel(sxC, centralSulcusY(Math.abs(sxC)), size);
      cPts.push(`${i === 0 ? "M" : "L"} ${pxC.toFixed(1)} ${pyC.toFixed(1)}`);

      const sxO = sign * (0.32 + (i / 12) * 2.08);
      const [pxO, pyO] = planarToPixel(sxO, occipitalSulcusY(Math.abs(sxO)), size);
      oPts.push(`${i === 0 ? "M" : "L"} ${pxO.toFixed(1)} ${pyO.toFixed(1)}`);
    }
    const sPts: string[] = [];
    for (let i = 0; i <= 10; i++) {
      const sy = -1.45 + (i / 10) * 2.45;
      const [pxS, pyS] = planarToPixel(sign * sylvianSulcusX(sy), sy, size);
      sPts.push(`${i === 0 ? "M" : "L"} ${pxS.toFixed(1)} ${pyS.toFixed(1)}`);
    }
    sulcalVeins.push(
      `<path d="${cPts.join(" ")}" fill="none" stroke="#b8b8b8" stroke-width="1.7" opacity="0.65" />`,
      `<path d="${oPts.join(" ")}" fill="none" stroke="#b8b8b8" stroke-width="1.7" opacity="0.65" />`,
      `<path d="${sPts.join(" ")}" fill="none" stroke="#b8b8b8" stroke-width="1.7" opacity="0.65" />`
    );
  }

  // Multi-weight (`2.6px` primary + `1.1px` capillary) 45°/90° PCB arteries
  const arterySvgPaths = ARTERY_PATHS.map((art) => {
    const d = art.points
      .map(([sx, sy], idx) => {
        const [px, py] = planarToPixel(sx, sy, size);
        return `${idx === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`;
      })
      .join(" ");
    const width = art.weight === "primary" ? "2.6" : "1.1";
    const stroke = art.weight === "primary" ? "#ffffff" : "#c8c8c8";
    return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" />`;
  }).join("\n    ");

  const chipletClips = CHIPLET_CONTOURS.map((c) => {
    const extra =
      c.id === "cerebellum"
        ? cerebellarFolia.join("\n      ")
        : `${outerGyriArcs.join("\n      ")}\n      ${sulcalVeins.join("\n      ")}`;

    return `<g clip-path="url(#clip-${c.id})">
      ${extra}
      ${arterySvgPaths}
    </g>`;
  }).join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#000000" />
  <defs>
    ${clipDefs}
  </defs>
  ${chipletClips}
</svg>`;
}

// ── Channel G: Split-Hemisphere Interposer Buses & Twin Medial Trunk Rails ─

function buildInterposerChannelGSvg(size = MAP_SIZE): string {
  const interACon = INTERPOSER_CONTOURS.filter((c) => c.tier === "A");
  const interBCon = INTERPOSER_CONTOURS.filter((c) => c.tier === "B");

  // Intra-hemisphere redistribution buses (strictly unilateral — never crossing sx = 0 except delicate callosal arches)
  const busPaths = ARTERY_PATHS.map((art) => {
    const d = art.points
      .map(([sx, sy], idx) => {
        const [px, py] = planarToPixel(sx, sy, size);
        return `${idx === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`;
      })
      .join(" ");
    return `<path d="${d}" fill="none" stroke="#e2e2e2" stroke-width="${art.weight === "primary" ? "1.9" : "1.0"}" opacity="0.88" />`;
  }).join("\n    ");

  // Fine recessed sub-cortical cross-callosal micro-bridges inside the fusiform thalamic cleft
  const callosalBridges: string[] = [];
  for (const sy of [-0.46, -0.14, 0.18, 0.48]) {
    const [lx, py] = planarToPixel(-0.78, sy, size);
    const [rx] = planarToPixel(0.78, sy, size);
    callosalBridges.push(
      `<line x1="${lx.toFixed(1)}" y1="${py.toFixed(1)}" x2="${rx.toFixed(1)}" y2="${py.toFixed(1)}" stroke="#cfcfcf" stroke-width="1.2" opacity="0.7" />`
    );
  }

  // Tiny precision `r=2.8px` via micro-collars at TSV vertices
  const microCollars = TSV_PADS.map((p) => {
    const [px, py] = planarToPixel(p.sx, p.sy, size);
    return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.8" fill="none" stroke="#ffffff" stroke-width="1.1" />`;
  }).join("\n    ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#000000" />
  <defs>
    <clipPath id="clip-split-interposers">
      ${interACon.map((c) => `<path d="${contourToSvgPath(c.contour, size)}" />`).join("\n      ")}
    </clipPath>
  </defs>
  ${callosalBridges.join("\n  ")}
  <g clip-path="url(#clip-split-interposers)">
    ${interACon.map((c) => `<path d="${contourToSvgPath(c.contour, size)}" fill="none" stroke="#d4d4d4" stroke-width="2.6" />`).join("\n    ")}
    ${interBCon.map((c) => `<path d="${contourToSvgPath(c.contour, size)}" fill="none" stroke="#e4e4e4" stroke-width="1.5" stroke-dasharray="9 5" />`).join("\n    ")}
    ${busPaths}
    ${microCollars}
  </g>
</svg>`;
}

// ── Channel B: Pinpoint `1.8px–2.8px` Synaptic Star-Sparks + Fusiform Core ─

function buildPinpointSparksChannelBSvg(size = MAP_SIZE): string {
  const [coreCx, coreCy] = planarToPixel(0, 0.04, size);

  const sparks = TSV_PADS.map((p) => {
    const [px, py] = planarToPixel(p.sx, p.sy, size);
    const coreR = p.isCoreVertex ? 2.7 : 2.0;
    const arm = p.isCoreVertex ? 5.8 : 4.2;
    return `<line x1="${(px - arm).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px + arm).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#d8d8d8" stroke-width="0.95" />
    <line x1="${px.toFixed(1)}" y1="${(py - arm).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(py + arm).toFixed(1)}" stroke="#d8d8d8" stroke-width="0.95" />
    <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${coreR.toFixed(1)}" fill="#ffffff" />`;
  }).join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#000000" />
  <defs>
    <radialGradient id="thalamusDiamondGlow">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="1" />
      <stop offset="32%" stop-color="#d2d2d2" stop-opacity="0.78" />
      <stop offset="68%" stop-color="#585858" stop-opacity="0.32" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0" />
    </radialGradient>
  </defs>
  <!-- Central Fusiform Thalamus Radiant Core Intensity -->
  <ellipse cx="${coreCx.toFixed(1)}" cy="${coreCy.toFixed(1)}" rx="38" ry="62" fill="url(#thalamusDiamondGlow)" />
  ${sparks}
</svg>`;
}

// ── Multi-Scale Sobel Normal Map (`cortical-normal.webp`) ──────────────────

async function buildMultiScaleSobelNormalBuffer(
  gyriLuminance: Float32Array,
  rTraces: Buffer,
  bSparks: Buffer,
  size = MAP_SIZE
): Promise<Buffer> {
  const plateauSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" fill="#000000" />
    ${CHIPLET_CONTOURS.map((c) => `<path d="${contourToSvgPath(c.contour, size)}" fill="#ffffff" />`).join("\n    ")}
  </svg>`;

  const edgeDampBuf = await sharp(Buffer.from(plateauSvg))
    .resize(size, size)
    .greyscale()
    .blur(6.0)
    .raw()
    .toBuffer();

  const height = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    // Attenuate height perturbations along outer contour borders (3D mesh handles macro vault curvature)
    const rimDamp = Math.max(0, Math.min(1, (edgeDampBuf[i] / 255 - 0.48) / 0.42));
    const sculptedGyri = gyriLuminance[i];
    const pcbGroove = rTraces[i] / 255;
    const sparkPin = bSparks[i] / 255;
    height[i] = (sculptedGyri * 0.56 - pcbGroove * 0.26 + sparkPin * 0.12) * rimDamp;
  }

  const normalRgb = Buffer.alloc(size * size * 3);
  const strength = 3.6;

  const sampleH = (x: number, y: number): number => {
    const cx = Math.max(0, Math.min(size - 1, x));
    const cy = Math.max(0, Math.min(size - 1, y));
    return height[cy * size + cx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      const nxRaw = -dX * strength;
      const nyRaw = dY * strength;
      const nzRaw = 1.0;
      const invLen = 1.0 / Math.hypot(nxRaw, nyRaw, nzRaw);

      const outIdx = (y * size + x) * 3;
      normalRgb[outIdx] = Math.round((nxRaw * invLen * 0.5 + 0.5) * 255);
      normalRgb[outIdx + 1] = Math.round((nyRaw * invLen * 0.5 + 0.5) * 255);
      normalRgb[outIdx + 2] = Math.round((nzRaw * invLen * 0.5 + 0.5) * 255);
    }
  }

  return normalRgb;
}

// ── Split-Hemisphere Gossamer Gyri Filament Canopy (`cloud-canopy.webp`) ───

function spectralNodeHex(coreProx: number): string {
  if (coreProx > 0.72) return "#fbbf24"; // 22k Bronze-Gold core
  if (coreProx > 0.44) return "#a855f7"; // Dark Tyrian Plum-Amethyst mid-gyri
  if (coreProx > 0.2) return "#4ade80"; // Forest Emerald outer gyri
  return "#cbd5e1"; // Black-Opal specular silver ridges
}

function buildSplitCloudCanopySvg(size = MAP_SIZE): string {
  const splitHulls = INTERPOSER_CONTOURS.filter((c) => c.tier === "A");

  // Sample sparse pinpoint jewel glints along outer/mid gyri (zero grey cobweb polylines)
  const pinpointNodes: string[] = [];
  for (let i = 0; i < GYRI_CLOUD_NODES.length; i += 4) {
    const n = GYRI_CLOUD_NODES[i];
    if (n.coreProximity > 0.82) continue;
    const [px, py] = planarToPixel(n.position[0], -n.position[2], size);
    const hex = spectralNodeHex(n.coreProximity);
    pinpointNodes.push(
      `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(1.15 * n.scale).toFixed(2)}" fill="${hex}" fill-opacity="0.65" />`
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <clipPath id="split-hemisphere-canopy">
      ${splitHulls.map((c) => `<path d="${contourToSvgPath(c.contour, size)}" />`).join("\n      ")}
    </clipPath>
  </defs>
  <!-- Sparse jewel-toned pinpoint glints only, keeping Black-Opal gyri clear -->
  <g clip-path="url(#split-hemisphere-canopy)">
    ${pinpointNodes.join("\n    ")}
  </g>
</svg>`;
}

// ── Optional Live `gemini-nano-banana-3` API Pass ──────────────────────────

function extractFirstInlineImageBuffer(response: unknown): Buffer | null {
  const candidates = (
    response as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ inlineData?: { data?: string } }>;
        };
      }>;
    }
  )?.candidates;

  for (const cand of candidates ?? []) {
    for (const part of cand.content?.parts ?? []) {
      if (part.inlineData?.data) {
        return Buffer.from(part.inlineData.data, "base64");
      }
    }
  }
  return null;
}

async function tryLiveNanoBanana3Refresh(apiKey: string): Promise<Buffer | null> {
  try {
    const ai = new GoogleGenAI({ apiKey });
    const resp = await ai.models.generateContent({
      model: "gemini-nano-banana-3",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: "Strict 90-degree orthographic top-down dark-obsidian Cyber Brain over pure #000000 background: sculpted anatomical outer cerebral gyri folds morphing inward into 45-degree copper-gold (#f8ab1c), cyan (#2be8c9), and violet (#8c2cfb) PCB arteries, open central longitudinal fissure, glowing rotated diamond thalamus nexus (#ff005d, #75f6e1), pinpoint trace-vertex sparks, and symmetric posterior-inferior striated cerebellum + tapered brainstem trunk.",
            },
          ],
        },
      ],
      config: {
        responseModalities: ["IMAGE"],
        imageConfig: {
          imageSize: "1024x1024",
          background: Background.OPAQUE,
        },
      },
    });
    return extractFirstInlineImageBuffer(resp);
  } catch (err) {
    console.warn("[generate:brain] Live API pass skipped:", (err as Error).message);
    return null;
  }
}

// ── Directory Recursive Byte Sum Helper ────────────────────────────────────

async function sumDirectoryBytes(dir: string): Promise<number> {
  let total = 0;
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += await sumDirectoryBytes(full);
    } else {
      const s = await stat(full);
      total += s.size;
    }
  }
  return total;
}

type RasterPassKind =
  | "arbor"
  | "thalamus-gem"
  | "cortex-back"
  | "cortex-front"
  | "cereb-back"
  | "cereb-front"
  | "light-string";

interface ProjectedTri {
  kind: RasterPassKind;
  centDepth: number;
  sx0: number;
  sy0: number;
  z0: number;
  sx1: number;
  sy1: number;
  z1: number;
  sx2: number;
  sy2: number;
  z2: number;
  wx0: number;
  wy0: number;
  wz0: number;
  wx1: number;
  wy1: number;
  wz1: number;
  wx2: number;
  wy2: number;
  wz2: number;
  nx0: number;
  ny0: number;
  nz0: number;
  nx1: number;
  ny1: number;
  nz1: number;
  nx2: number;
  ny2: number;
  nz2: number;
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  u2: number;
  v2: number;
  s0: number;
  s1: number;
  s2: number;
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smoothstepVal(e0: number, e1: number, x: number): number {
  const span = e1 - e0;
  if (Math.abs(span) < 1e-6) return x >= e0 ? 1 : 0;
  const t = clamp01((x - e0) / span);
  return t * t * (3 - 2 * t);
}

async function renderCrystalBrainReferenceRaw(
  size: number,
  packedMasks: Buffer,
  normalRaw: Buffer,
  maskSize: number
): Promise<Buffer> {
  const S = BRAIN_MACRO_SCALE;
  const cosY = Math.cos(HERO_BASE_YAW);
  const sinY = Math.sin(HERO_BASE_YAW);

  const dist = HERO_REF_DIST;
  const pitchRad = (18 * Math.PI) / 180;
  const yawRad = (-10 * Math.PI) / 180;
  const tx = 0;
  const ty = -0.18 * S;
  const tz = 0.12 * S;

  const horizDist = dist * Math.cos(pitchRad);
  const camX = tx + horizDist * Math.sin(yawRad);
  const camY = ty + dist * Math.sin(pitchRad);
  const camZ = tz + horizDist * Math.cos(yawRad);

  // Camera orthonormal basis matching Three.js lookAt(target) with Y-up
  let fx = tx - camX;
  let fy = ty - camY;
  let fz = tz - camZ;
  const fLen = Math.hypot(fx, fy, fz);
  fx /= fLen;
  fy /= fLen;
  fz /= fLen;

  // right = normalize(fwd x (0, 1, 0)) = (-fz, 0, fx)
  let rx = -fz;
  const ry = 0;
  let rz = fx;
  const rLen = Math.hypot(rx, ry, rz);
  rx /= rLen;
  rz /= rLen;

  // up = right x fwd
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;

  const focal = 1.0 / Math.tan(((HERO_FOV_DEG * Math.PI) / 180) * 0.5);
  const halfSize = size * 0.5;
  const pxCount = size * size;
  const zBuf = new Float32Array(pxCount).fill(1e9);
  const accum = new Float32Array(pxCount * 4); // premultiplied linear HDR RGBA

  const xformWorldPos = (
    lx: number,
    ly: number,
    lz: number,
    offY = 0,
    offZ = 0
  ): [number, number, number] => {
    const px = lx;
    const py = ly + offY;
    const pz = lz + offZ;
    return [
      (px * cosY + pz * sinY) * S,
      py * S,
      (-px * sinY + pz * cosY) * S,
    ];
  };

  const xformWorldNorm = (nx: number, ny: number, nz: number): [number, number, number] => {
    const wx = nx * cosY + nz * sinY;
    const wy = ny;
    const wz = -nx * sinY + nz * cosY;
    const nl = Math.max(1e-6, Math.hypot(wx, wy, wz));
    return [wx / nl, wy / nl, wz / nl];
  };

  const projectPoint = (
    wx: number,
    wy: number,
    wz: number
  ): [number, number, number] => {
    const dx = wx - camX;
    const dy = wy - camY;
    const dz = wz - camZ;
    const depth = dx * fx + dy * fy + dz * fz;
    const vx = dx * rx + dy * ry + dz * rz;
    const vy = dx * ux + dy * uy + dz * uz;
    const invZ = 1.0 / Math.max(0.1, depth);
    const sx = (vx * focal * invZ + 1.0) * halfSize;
    const sy = (1.0 - vy * focal * invZ) * halfSize;
    return [sx, sy, depth];
  };

  const sampleMaskR = (u: number, v: number): number => {
    const ix = Math.max(0, Math.min(maskSize - 1, Math.round(clamp01(u) * (maskSize - 1))));
    const iy = Math.max(0, Math.min(maskSize - 1, Math.round((1 - clamp01(v)) * (maskSize - 1))));
    return packedMasks[(iy * maskSize + ix) * 3] / 255;
  };

  const sampleMaskG = (u: number, v: number): number => {
    const ix = Math.max(0, Math.min(maskSize - 1, Math.round(clamp01(u) * (maskSize - 1))));
    const iy = Math.max(0, Math.min(maskSize - 1, Math.round((1 - clamp01(v)) * (maskSize - 1))));
    return packedMasks[(iy * maskSize + ix) * 3 + 1] / 255;
  };

  const sampleNormal = (u: number, v: number): [number, number] => {
    const ix = Math.max(0, Math.min(maskSize - 1, Math.round(clamp01(u) * (maskSize - 1))));
    const iy = Math.max(0, Math.min(maskSize - 1, Math.round((1 - clamp01(v)) * (maskSize - 1))));
    const p3 = (iy * maskSize + ix) * 3;
    return [(normalRaw[p3] / 255) * 2 - 1, (normalRaw[p3 + 1] / 255) * 2 - 1];
  };

  const lKeyX = -0.48;
  const lKeyY = 0.82;
  const lKeyZ = 0.56;
  const lKeyL = Math.hypot(lKeyX, lKeyY, lKeyZ);
  const lkX = lKeyX / lKeyL;
  const lkY = lKeyY / lKeyL;
  const lkZ = lKeyZ / lKeyL;

  const lRimX = 0.18;
  const lRimY = 0.65;
  const lRimZ = -0.78;
  const lRimL = Math.hypot(lRimX, lRimY, lRimZ);
  const lrX = lRimX / lRimL;
  const lrY = lRimY / lRimL;
  const lrZ = lRimZ / lRimL;

  const rasterizeTri = (
    sx0: number,
    sy0: number,
    z0: number,
    sx1: number,
    sy1: number,
    z1: number,
    sx2: number,
    sy2: number,
    z2: number,
    shadePixel: (px: number, py: number, b0: number, b1: number, b2: number, depth: number) => void
  ) => {
    const area = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0);
    if (Math.abs(area) < 1e-4) return;
    const invArea = 1.0 / area;

    const minX = Math.max(0, Math.floor(Math.min(sx0, sx1, sx2)));
    const maxX = Math.min(size - 1, Math.ceil(Math.max(sx0, sx1, sx2)));
    const minY = Math.max(0, Math.floor(Math.min(sy0, sy1, sy2)));
    const maxY = Math.min(size - 1, Math.ceil(Math.max(sy0, sy1, sy2)));

    for (let py = minY; py <= maxY; py++) {
      const cy = py + 0.5;
      for (let px = minX; px <= maxX; px++) {
        const cx = px + 0.5;
        const w0 = ((sx1 - cx) * (sy2 - cy) - (sx2 - cx) * (sy1 - cy)) * invArea;
        if (w0 < -0.001) continue;
        const w1 = ((sx2 - cx) * (sy0 - cy) - (sx0 - cx) * (sy2 - cy)) * invArea;
        if (w1 < -0.001) continue;
        const w2 = 1.0 - w0 - w1;
        if (w2 < -0.001) continue;
        const depth = w0 * z0 + w1 * z1 + w2 * z2;
        if (depth <= 0.2) continue;
        shadePixel(px, py, w0, w1, w2, depth);
      }
    }
  };

  // ── Pass 1: Opaque Armor Cradle + Thalamus Inner Core (Z-buffered) ───────
  const armor = buildArmorMeshData();
  for (let i = 0; i < armor.positions.length; i += 9) {
    const vA = i / 3;
    const vB = vA + 1;
    const vC = vA + 2;
    const w0 = xformWorldPos(armor.positions[vA * 3], armor.positions[vA * 3 + 1], armor.positions[vA * 3 + 2]);
    const w1 = xformWorldPos(armor.positions[vB * 3], armor.positions[vB * 3 + 1], armor.positions[vB * 3 + 2]);
    const w2 = xformWorldPos(armor.positions[vC * 3], armor.positions[vC * 3 + 1], armor.positions[vC * 3 + 2]);
    const p0 = projectPoint(w0[0], w0[1], w0[2]);
    const p1 = projectPoint(w1[0], w1[1], w1[2]);
    const p2 = projectPoint(w2[0], w2[1], w2[2]);
    if ((p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1]) >= 0) continue;

    const n0 = xformWorldNorm(armor.normals[vA * 3], armor.normals[vA * 3 + 1], armor.normals[vA * 3 + 2]);
    const n1 = xformWorldNorm(armor.normals[vB * 3], armor.normals[vB * 3 + 1], armor.normals[vB * 3 + 2]);
    const n2 = xformWorldNorm(armor.normals[vC * 3], armor.normals[vC * 3 + 1], armor.normals[vC * 3 + 2]);

    const u0 = armor.uvs[vA * 2];
    const vv0 = armor.uvs[vA * 2 + 1];
    const u1 = armor.uvs[vB * 2];
    const vv1 = armor.uvs[vB * 2 + 1];
    const u2 = armor.uvs[vC * 2];
    const vv2 = armor.uvs[vC * 2 + 1];
    const bev0 = armor.bevelMasks[vA];
    const bev1 = armor.bevelMasks[vB];
    const bev2 = armor.bevelMasks[vC];

    rasterizeTri(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], (px, py, b0, b1, b2, depth) => {
      const idx = py * size + px;
      if (depth >= zBuf[idx]) return;
      zBuf[idx] = depth;

      const wx = b0 * w0[0] + b1 * w1[0] + b2 * w2[0];
      const wy = b0 * w0[1] + b1 * w1[1] + b2 * w2[1];
      const wz = b0 * w0[2] + b1 * w1[2] + b2 * w2[2];
      let nx = b0 * n0[0] + b1 * n1[0] + b2 * n2[0];
      let ny = b0 * n0[1] + b1 * n1[1] + b2 * n2[1];
      let nz = b0 * n0[2] + b1 * n1[2] + b2 * n2[2];
      const nl = Math.max(1e-6, Math.hypot(nx, ny, nz));
      nx /= nl;
      ny /= nl;
      nz /= nl;

      let vx = camX - wx;
      let vy = camY - wy;
      let vz = camZ - wz;
      const vl = Math.max(1e-6, Math.hypot(vx, vy, vz));
      vx /= vl;
      vy /= vl;
      vz /= vl;

      const u = b0 * u0 + b1 * u1 + b2 * u2;
      const v = b0 * vv0 + b1 * vv1 + b2 * vv2;
      const bev = b0 * bev0 + b1 * bev1 + b2 * bev2;

      let r = 0;
      let g = 0;
      let b = 0;
      if (v < -0.5) {
        r = 1.05;
        g = 0.72;
        b = 0.22;
      } else {
        const ndv = clamp01(Math.abs(nx * vx + ny * vy + nz * vz));
        const fresnel = Math.pow(1 - ndv, 2.4);
        const keyDiff = Math.max(0, nx * lkX + ny * lkY + nz * lkZ);
        const rdot = Math.max(0, (2 * (nx * lkX + ny * lkY + nz * lkZ) * nx - lkX) * vx +
          (2 * (nx * lkX + ny * lkY + nz * lkZ) * ny - lkY) * vy +
          (2 * (nx * lkX + ny * lkY + nz * lkZ) * nz - lkZ) * vz);
        const keySpec = Math.pow(rdot, 34);
        const etch = smoothstepVal(0.32, 0.82, sampleMaskG(u, Math.abs(v))) * 0.08 * bev;
        const seamU = Math.min(Math.abs(u - 0.22), Math.min(Math.abs(u - 0.48), Math.abs(u - 0.74)));
        const seamV = Math.abs(v - 0.38);
        const panelSeam = (1 - smoothstepVal(0.004, 0.015, Math.min(seamU, seamV * 0.85))) * bev * (v > -0.1 ? 1 : 0);
        const chamfer = 1 - smoothstepVal(0.25, 0.75, bev);
        const baseL = 0.016 + 0.072 * keyDiff;
        const seamMul = 1 - 0.78 * panelSeam;
        r = (baseL + 0.32 * keySpec + 0.14 * fresnel + etch + chamfer * 0.2) * seamMul;
        g = (baseL * 1.05 + 0.26 * keySpec + 0.13 * fresnel + etch * 0.8 + chamfer * 0.18) * seamMul;
        b = (baseL * 1.32 + 0.22 * keySpec + 0.15 * fresnel + etch * 0.7 + chamfer * 0.22) * seamMul;
      }

      const o4 = idx * 4;
      accum[o4] = r;
      accum[o4 + 1] = g;
      accum[o4 + 2] = b;
      accum[o4 + 3] = 1;
    });
  }

  const thalamus = buildThalamusGemMeshData(0.92);
  for (let i = 0; i < thalamus.innerPositions.length; i += 9) {
    const vA = i / 3;
    const vB = vA + 1;
    const vC = vA + 2;
    const w0 = xformWorldPos(thalamus.innerPositions[vA * 3], thalamus.innerPositions[vA * 3 + 1], thalamus.innerPositions[vA * 3 + 2], CORE_SADDLE_Y, 0.05);
    const w1 = xformWorldPos(thalamus.innerPositions[vB * 3], thalamus.innerPositions[vB * 3 + 1], thalamus.innerPositions[vB * 3 + 2], CORE_SADDLE_Y, 0.05);
    const w2 = xformWorldPos(thalamus.innerPositions[vC * 3], thalamus.innerPositions[vC * 3 + 1], thalamus.innerPositions[vC * 3 + 2], CORE_SADDLE_Y, 0.05);
    const p0 = projectPoint(w0[0], w0[1], w0[2]);
    const p1 = projectPoint(w1[0], w1[1], w1[2]);
    const p2 = projectPoint(w2[0], w2[1], w2[2]);
    if ((p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1]) >= 0) continue;

    rasterizeTri(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], (px, py, _b0, _b1, _b2, depth) => {
      const idx = py * size + px;
      if (depth >= zBuf[idx]) return;
      zBuf[idx] = depth;
      const o4 = idx * 4;
      accum[o4] = 1.28;
      accum[o4 + 1] = 0.86;
      accum[o4 + 2] = 0.34;
      accum[o4 + 3] = 1;
    });
  }

  // ── Pass 2: Collect Depth-Sorted Transparent Crystal & Arbor Triangles ────
  const tris: ProjectedTri[] = [];

  const pushNonIndexedMesh = (
    kind: RasterPassKind,
    positions: Float32Array,
    normals: Float32Array,
    uvs: Float32Array | null,
    scalers: Float32Array | null,
    cullMode: "none" | "front" | "back",
    offY = 0,
    offZ = 0
  ) => {
    for (let i = 0; i < positions.length; i += 9) {
      const vA = i / 3;
      const vB = vA + 1;
      const vC = vA + 2;
      const inflate = kind === "arbor" ? 0.008 : kind === "light-string" ? 0.011 : 0;
      const w0 = xformWorldPos(
        positions[vA * 3] + normals[vA * 3] * inflate,
        positions[vA * 3 + 1] + normals[vA * 3 + 1] * inflate,
        positions[vA * 3 + 2] + normals[vA * 3 + 2] * inflate,
        offY,
        offZ
      );
      const w1 = xformWorldPos(
        positions[vB * 3] + normals[vB * 3] * inflate,
        positions[vB * 3 + 1] + normals[vB * 3 + 1] * inflate,
        positions[vB * 3 + 2] + normals[vB * 3 + 2] * inflate,
        offY,
        offZ
      );
      const w2 = xformWorldPos(
        positions[vC * 3] + normals[vC * 3] * inflate,
        positions[vC * 3 + 1] + normals[vC * 3 + 1] * inflate,
        positions[vC * 3 + 2] + normals[vC * 3 + 2] * inflate,
        offY,
        offZ
      );
      const p0 = projectPoint(w0[0], w0[1], w0[2]);
      const p1 = projectPoint(w1[0], w1[1], w1[2]);
      const p2 = projectPoint(w2[0], w2[1], w2[2]);
      if (p0[2] <= 0.2 || p1[2] <= 0.2 || p2[2] <= 0.2) continue;

      const area = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1]);
      if (cullMode === "front" && area >= 0) continue;
      if (cullMode === "back" && area <= 0) continue;

      const n0 = xformWorldNorm(normals[vA * 3], normals[vA * 3 + 1], normals[vA * 3 + 2]);
      const n1 = xformWorldNorm(normals[vB * 3], normals[vB * 3 + 1], normals[vB * 3 + 2]);
      const n2 = xformWorldNorm(normals[vC * 3], normals[vC * 3 + 1], normals[vC * 3 + 2]);

      tris.push({
        kind,
        centDepth: (p0[2] + p1[2] + p2[2]) / 3,
        sx0: p0[0], sy0: p0[1], z0: p0[2],
        sx1: p1[0], sy1: p1[1], z1: p1[2],
        sx2: p2[0], sy2: p2[1], z2: p2[2],
        wx0: w0[0], wy0: w0[1], wz0: w0[2],
        wx1: w1[0], wy1: w1[1], wz1: w1[2],
        wx2: w2[0], wy2: w2[1], wz2: w2[2],
        nx0: n0[0], ny0: n0[1], nz0: n0[2],
        nx1: n1[0], ny1: n1[1], nz1: n1[2],
        nx2: n2[0], ny2: n2[1], nz2: n2[2],
        u0: uvs ? uvs[vA * 2] : 0.5, v0: uvs ? uvs[vA * 2 + 1] : 0.5,
        u1: uvs ? uvs[vB * 2] : 0.5, v1: uvs ? uvs[vB * 2 + 1] : 0.5,
        u2: uvs ? uvs[vC * 2] : 0.5, v2: uvs ? uvs[vC * 2 + 1] : 0.5,
        s0: scalers ? scalers[vA] : 0,
        s1: scalers ? scalers[vB] : 0,
        s2: scalers ? scalers[vC] : 0,
      });
    }
  };

  const pushIndexedMesh = (
    backKind: RasterPassKind,
    frontKind: RasterPassKind,
    positions: Float32Array,
    normals: Float32Array,
    uvs: Float32Array | null,
    sulcus: Float32Array,
    indices: Uint32Array
  ) => {
    const vCount = positions.length / 3;
    const proj = new Float32Array(vCount * 3);
    const wPos = new Float32Array(vCount * 3);
    const wNorm = new Float32Array(vCount * 3);
    for (let i = 0; i < vCount; i++) {
      const wp = xformWorldPos(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      const wn = xformWorldNorm(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]);
      const pp = projectPoint(wp[0], wp[1], wp[2]);
      wPos[i * 3] = wp[0];
      wPos[i * 3 + 1] = wp[1];
      wPos[i * 3 + 2] = wp[2];
      wNorm[i * 3] = wn[0];
      wNorm[i * 3 + 1] = wn[1];
      wNorm[i * 3 + 2] = wn[2];
      proj[i * 3] = pp[0];
      proj[i * 3 + 1] = pp[1];
      proj[i * 3 + 2] = pp[2];
    }

    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i];
      const b = indices[i + 1];
      const c = indices[i + 2];
      const z0 = proj[a * 3 + 2];
      const z1 = proj[b * 3 + 2];
      const z2 = proj[c * 3 + 2];
      if (z0 <= 0.2 || z1 <= 0.2 || z2 <= 0.2) continue;

      const sx0 = proj[a * 3];
      const sy0 = proj[a * 3 + 1];
      const sx1 = proj[b * 3];
      const sy1 = proj[b * 3 + 1];
      const sx2 = proj[c * 3];
      const sy2 = proj[c * 3 + 1];
      const area = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0);
      if (Math.abs(area) < 1e-4) continue;
      const isBack = area > 0;

      tris.push({
        kind: isBack ? backKind : frontKind,
        centDepth: (z0 + z1 + z2) / 3,
        sx0, sy0, z0,
        sx1, sy1, z1,
        sx2, sy2, z2,
        wx0: wPos[a * 3], wy0: wPos[a * 3 + 1], wz0: wPos[a * 3 + 2],
        wx1: wPos[b * 3], wy1: wPos[b * 3 + 1], wz1: wPos[b * 3 + 2],
        wx2: wPos[c * 3], wy2: wPos[c * 3 + 1], wz2: wPos[c * 3 + 2],
        nx0: wNorm[a * 3], ny0: wNorm[a * 3 + 1], nz0: wNorm[a * 3 + 2],
        nx1: wNorm[b * 3], ny1: wNorm[b * 3 + 1], nz1: wNorm[b * 3 + 2],
        nx2: wNorm[c * 3], ny2: wNorm[c * 3 + 1], nz2: wNorm[c * 3 + 2],
        u0: uvs ? uvs[a * 2] : 0.5, v0: uvs ? uvs[a * 2 + 1] : 0.5,
        u1: uvs ? uvs[b * 2] : 0.5, v1: uvs ? uvs[b * 2 + 1] : 0.5,
        u2: uvs ? uvs[c * 2] : 0.5, v2: uvs ? uvs[c * 2 + 1] : 0.5,
        s0: sulcus[a], s1: sulcus[b], s2: sulcus[c],
      });
    }
  };

  const arbor = buildInternalNeuralArborMeshData();
  const leftHemi = buildHemisphereMeshData(-1, 64);
  const rightHemi = buildHemisphereMeshData(1, 64);
  const cereb = buildCerebellumMeshData(24);
  const strings = buildVentralLightStringsMeshData();

  pushNonIndexedMesh("arbor", arbor.positions, arbor.normals, arbor.uvs, arbor.branchHashes, "none");
  pushNonIndexedMesh("thalamus-gem", thalamus.gemPositions, thalamus.gemNormals, null, null, "front", CORE_SADDLE_Y, 0.05);
  pushIndexedMesh("cortex-back", "cortex-front", leftHemi.positions, leftHemi.normals, leftHemi.uvs, leftHemi.sulcusDepths, leftHemi.indices);
  pushIndexedMesh("cortex-back", "cortex-front", rightHemi.positions, rightHemi.normals, rightHemi.uvs, rightHemi.sulcusDepths, rightHemi.indices);
  pushIndexedMesh("cereb-back", "cereb-front", cereb.positions, cereb.normals, null, cereb.sulcusDepths, cereb.indices);
  pushNonIndexedMesh("light-string", strings.positions, strings.normals, strings.uvs, strings.strandHashes, "none");

  // Strict back-to-front depth sort
  tris.sort((a, b) => b.centDepth - a.centDepth);

  for (const t of tris) {
    rasterizeTri(t.sx0, t.sy0, t.z0, t.sx1, t.sy1, t.z1, t.sx2, t.sy2, t.z2, (px, py, b0, b1, b2, depth) => {
      const idx = py * size + px;
      if (depth >= zBuf[idx]) return;

      const wx = b0 * t.wx0 + b1 * t.wx1 + b2 * t.wx2;
      const wy = b0 * t.wy0 + b1 * t.wy1 + b2 * t.wy2;
      const wz = b0 * t.wz0 + b1 * t.wz1 + b2 * t.wz2;
      let nx = b0 * t.nx0 + b1 * t.nx1 + b2 * t.nx2;
      let ny = b0 * t.ny0 + b1 * t.ny1 + b2 * t.ny2;
      let nz = b0 * t.nz0 + b1 * t.nz1 + b2 * t.nz2;
      const nl = Math.max(1e-6, Math.hypot(nx, ny, nz));
      nx /= nl;
      ny /= nl;
      nz /= nl;

      let vx = camX - wx;
      let vy = camY - wy;
      let vz = camZ - wz;
      const vl = Math.max(1e-6, Math.hypot(vx, vy, vz));
      vx /= vl;
      vy /= vl;
      vz /= vl;

      const u = b0 * t.u0 + b1 * t.u1 + b2 * t.u2;
      const v = b0 * t.v0 + b1 * t.v1 + b2 * t.v2;
      const sVal = b0 * t.s0 + b1 * t.s1 + b2 * t.s2;

      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;
      let additive = false;

      if (t.kind === "arbor") {
        additive = true;
        const ndv = clamp01(Math.abs(nx * vx + ny * vy + nz * vz));
        const core = Math.pow(ndv, 1.2);
        const pulse = Math.pow(0.5 + 0.5 * Math.sin(u * 10 - sVal * 6.283), 4);
        const tip = smoothstepVal(1.0, 0.76, u);
        const goldMix = 1 - smoothstepVal(0.22, 0.78, (sVal * 2.7 + u * 0.25) % 1);
        const br = goldMix * 0.98 + (1 - goldMix) * 0.62;
        const bg = goldMix * 0.68 + (1 - goldMix) * 0.28;
        const bb = goldMix * 0.26 + (1 - goldMix) * 0.98;
        const gain = (0.34 + 0.36 * core) * (0.58 + 0.52 * pulse);
        sr = (br + pulse * 0.25) * gain;
        sg = (bg + pulse * 0.2) * gain;
        sb = (bb + pulse * 0.16) * gain;
        sa = clamp01((0.18 + 0.28 * core + pulse * 0.16) * tip);
      } else if (t.kind === "light-string") {
        additive = true;
        const tipFade = smoothstepVal(1.0, 0.64, u) * smoothstepVal(0.0, 0.05, u);
        if (tipFade < 0.01) return;
        const ndv = clamp01(Math.abs(nx * vx + ny * vy + nz * vz));
        const core = Math.pow(ndv, 1.25);
        const flow = Math.pow(0.5 + 0.5 * Math.sin(u * 9 + sVal * 6.283), 4);
        const vioMix = smoothstepVal(0.25, 0.78, (sVal * 3.7 + u * 0.25) % 1);
        const br = (1 - vioMix) * 1.0 + vioMix * 0.66;
        const bg = (1 - vioMix) * 0.74 + vioMix * 0.36;
        const bb = (1 - vioMix) * 0.34 + vioMix * 0.96;
        const gain = 0.62 + 0.5 * core;
        sr = (br + flow * 0.38) * gain;
        sg = (bg + flow * 0.32) * gain;
        sb = (bb + flow * 0.26) * gain;
        sa = clamp01((0.38 + 0.48 * core + flow * 0.22) * tipFade);
      } else if (t.kind === "thalamus-gem") {
        const ndv = clamp01(Math.abs(nx * vx + ny * vy + nz * vz));
        const fresnel = Math.pow(1 - ndv, 2.4);
        sr = 0.55 + 0.68 * fresnel;
        sg = 0.28 + 0.45 * fresnel;
        sb = 0.88 + 0.25 * fresnel;
        sa = clamp01(0.24 + 0.66 * fresnel);
      } else if (t.kind === "cortex-back" || t.kind === "cereb-back") {
        const ndv = clamp01(Math.abs(nx * vx + ny * vy + nz * vz));
        const backFresnel = Math.pow(1 - ndv, 2.8);
        const sulcalSoft = Math.pow(smoothstepVal(0.34, 0.86, sVal), 1.65);
        const sulcalCore = Math.pow(smoothstepVal(0.68, 0.98, sVal), 2.3);
        const foliaEdge = Math.pow(smoothstepVal(0.48, 0.94, sVal), 2.0);
        const hairline = t.kind === "cortex-back" ? sulcalSoft * 0.46 + sulcalCore * 0.72 : foliaEdge;
        sr = 0.14 + 0.42 * backFresnel + hairline * 0.24;
        sg = 0.08 + 0.24 * backFresnel + hairline * 0.13;
        sb = 0.28 + 0.64 * backFresnel + hairline * 0.26;
        sa = clamp01(0.035 + backFresnel * 0.32 + hairline * 0.16);
      } else {
        // FrontSide smoked-quartz crystal shell + gentle gyral shoulder illumination
        const baseNdv = clamp01(Math.abs(nx * vx + ny * vy + nz * vz));
        if (t.kind === "cortex-front") {
          const [nsx, nsy] = sampleNormal(u, v);
          nx += nsx * 0.34;
          ny += nsy * 0.2;
          nz -= nsy * 0.34;
          const nnl = Math.max(1e-6, Math.hypot(nx, ny, nz));
          nx /= nnl;
          ny /= nnl;
          nz /= nnl;
        }
        const ndv = clamp01(Math.abs(nx * vx + ny * vy + nz * vz));
        const fresnel = Math.pow(1 - ndv, t.kind === "cortex-front" ? 3.4 : 3.3);

        const dotK = nx * lkX + ny * lkY + nz * lkZ;
        const rkX = 2 * dotK * nx - lkX;
        const rkY = 2 * dotK * ny - lkY;
        const rkZ = 2 * dotK * nz - lkZ;
        const keySpec = Math.pow(Math.max(0, rkX * vx + rkY * vy + rkZ * vz), 135);

        const dotR = nx * lrX + ny * lrY + nz * lrZ;
        const rrX = 2 * dotR * nx - lrX;
        const rrY = 2 * dotR * ny - lrY;
        const rrZ = 2 * dotR * nz - lrZ;
        const rimSpec = Math.pow(Math.max(0, rrX * vx + rrY * vy + rrZ * vz), 90);

        const glint = Math.min(1.8, keySpec * 1.45 + rimSpec * 1.1);
        const sulcalSoft = Math.pow(smoothstepVal(0.34, 0.86, sVal), 1.65);
        const sulcalCore = Math.pow(smoothstepVal(0.68, 0.98, sVal), 2.3);
        const foliaEdge = Math.pow(smoothstepVal(0.48, 0.94, sVal), 2.0);
        const hairline = t.kind === "cortex-front"
          ? sulcalSoft * 0.46 + sulcalCore * 0.72 + smoothstepVal(0.45, 0.88, sampleMaskR(u, v)) * sulcalSoft * 0.22
          : foliaEdge;
        const gyralCrown = 1 - smoothstepVal(0.28, 0.76, sVal);
        const gyralRim = t.kind === "cortex-front" ? gyralCrown * Math.pow(1 - baseNdv, 1.85) : 0;

        const edgeLock = clamp01(fresnel * 0.94 + glint * 0.65 + hairline * 0.46 + gyralRim * 0.30);
        sa = clamp01(0.055 + (0.86 - 0.055) * edgeLock);
        sr = 0.08 + 0.62 * fresnel + 0.24 * gyralRim + 1.18 * glint + hairline * 0.44;
        sg = 0.04 + 0.36 * fresnel + 0.14 * gyralRim + 1.14 * glint + hairline * 0.24;
        sb = 0.16 + 0.88 * fresnel + 0.36 * gyralRim + 1.28 * glint + hairline * 0.48;
      }

      if (sa < 0.008) return;
      const o4 = idx * 4;
      if (additive) {
        accum[o4] += sr * sa;
        accum[o4 + 1] += sg * sa;
        accum[o4 + 2] += sb * sa;
        accum[o4 + 3] = Math.min(1, accum[o4 + 3] + sa * (1 - accum[o4 + 3]));
      } else {
        const invA = 1 - sa;
        accum[o4] = sr * sa + accum[o4] * invA;
        accum[o4 + 1] = sg * sa + accum[o4 + 1] * invA;
        accum[o4 + 2] = sb * sa + accum[o4 + 2] * invA;
        accum[o4 + 3] = sa + accum[o4 + 3] * invA;
      }
    });
  }

  // Internal arbor synaptic node bokeh glints
  for (let i = 0; i < arbor.synapsePositions.length; i += 3) {
    const wp = xformWorldPos(arbor.synapsePositions[i], arbor.synapsePositions[i + 1], arbor.synapsePositions[i + 2]);
    const pp = projectPoint(wp[0], wp[1], wp[2]);
    if (pp[2] <= 0.2) continue;
    const rad = Math.max(2, Math.round(size * 0.0045));
    const cx = Math.round(pp[0]);
    const cy = Math.round(pp[1]);
    const isGold = arbor.synapseAccents[i / 3] < 0.5;
    for (let dy = -rad; dy <= rad; dy++) {
      const py = cy + dy;
      if (py < 0 || py >= size) continue;
      for (let dx = -rad; dx <= rad; dx++) {
        const px = cx + dx;
        if (px < 0 || px >= size) continue;
        const d = Math.hypot(dx, dy) / rad;
        if (d > 1) continue;
        const g = Math.pow(1 - d, 2.2) * 0.42;
        const idx = py * size + px;
        const o4 = idx * 4;
        accum[o4] += (isGold ? 1.15 : 0.78) * g;
        accum[o4 + 1] += (isGold ? 0.82 : 0.44) * g;
        accum[o4 + 2] += (isGold ? 0.34 : 1.15) * g;
        accum[o4 + 3] = Math.min(1, accum[o4 + 3] + g * 0.55);
      }
    }
  }

  // Pass 3: Soft HDR Bloom (> 1.02) + Linear->sRGB un-premultiplied RGBA8 output
  const bloomSrc = Buffer.alloc(pxCount * 3);
  for (let i = 0; i < pxCount; i++) {
    const o4 = i * 4;
    const o3 = i * 3;
    const r = accum[o4];
    const g = accum[o4 + 1];
    const b = accum[o4 + 2];
    const luma = r * 0.299 + g * 0.587 + b * 0.114;
    const over = Math.max(0, luma - 1.02);
    if (over > 0) {
      const sc = Math.min(1, over * 1.4);
      bloomSrc[o3] = Math.min(255, Math.round(r * sc * 180));
      bloomSrc[o3 + 1] = Math.min(255, Math.round(g * sc * 180));
      bloomSrc[o3 + 2] = Math.min(255, Math.round(b * sc * 180));
    }
  }

  const bloomBlur = await sharp(bloomSrc, {
    raw: { width: size, height: size, channels: 3 },
  })
    .blur(5.5)
    .raw()
    .toBuffer();

  const outRgba = Buffer.alloc(pxCount * 4);
  for (let i = 0; i < pxCount; i++) {
    const o4 = i * 4;
    const o3 = i * 3;
    const br = (bloomBlur[o3] / 255) * 0.62;
    const bg = (bloomBlur[o3 + 1] / 255) * 0.62;
    const bb = (bloomBlur[o3 + 2] / 255) * 0.62;
    const a = clamp01(accum[o4 + 3] + Math.max(br, bg, bb) * 0.45);
    if (a < 0.004) continue;
    const rLin = (accum[o4] + br) / a;
    const gLin = (accum[o4 + 1] + bg) / a;
    const bLin = (accum[o4 + 2] + bb) / a;
    outRgba[o4] = Math.min(255, Math.round(Math.pow(clamp01(rLin), 1 / 2.2) * 255));
    outRgba[o4 + 1] = Math.min(255, Math.round(Math.pow(clamp01(gLin), 1 / 2.2) * 255));
    outRgba[o4 + 2] = Math.min(255, Math.round(Math.pow(clamp01(bLin), 1 / 2.2) * 255));
    outRgba[o4 + 3] = Math.min(255, Math.round(a * 255));
  }

  return outRgba;
}

// ── Main Execution ─────────────────────────────────────────────────────────

async function main(): Promise<void> {
  await mkdir(BRAIN_OUT_DIR, { recursive: true });
  await mkdir(PROJECTS_OUT_DIR, { recursive: true });

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey && !(await fileExists(SOURCE_WEBP_PATH)) && !(await fileExists(SOURCE_JPG_PATH))) {
    const liveBuf = await tryLiveNanoBanana3Refresh(apiKey);
    if (liveBuf) {
      await sharp(liveBuf).webp({ quality: 78, effort: 6 }).toFile(SOURCE_WEBP_PATH);
    }
  }

  // 1. Ingest, crop, register & alpha-matte the Nano Banana Cyber-Brain source plate
  const { rgba: registeredAlbedoRgba, traceSignal, gyriLuminance } =
    await loadRegisteredCyberBrainSource(MAP_SIZE);

  const albedoPath = path.join(BRAIN_OUT_DIR, "cyber-cortex-albedo.webp");
  await sharp(registeredAlbedoRgba, {
    raw: { width: MAP_SIZE, height: MAP_SIZE, channels: 4 },
  })
    .webp({ quality: 68, alphaQuality: 74, effort: 6 })
    .toFile(albedoPath);

  // 2. RGB Channel-Packed Lithography Masks (`cortical-masks.webp`)
  const [rSvgBuf, gBuf, bBuf] = await Promise.all([
    sharp(Buffer.from(buildCorticalChannelRSvg(MAP_SIZE)))
      .resize(MAP_SIZE, MAP_SIZE)
      .greyscale()
      .raw()
      .toBuffer(),
    sharp(Buffer.from(buildInterposerChannelGSvg(MAP_SIZE)))
      .resize(MAP_SIZE, MAP_SIZE)
      .greyscale()
      .raw()
      .toBuffer(),
    sharp(Buffer.from(buildPinpointSparksChannelBSvg(MAP_SIZE)))
      .resize(MAP_SIZE, MAP_SIZE)
      .greyscale()
      .raw()
      .toBuffer(),
  ]);

  // Fuse source-plate extracted chromatic PCB arteries with deterministic 45° vector arteries in R!
  const rCombined = Buffer.alloc(MAP_SIZE * MAP_SIZE);
  const packedMasks = Buffer.alloc(MAP_SIZE * MAP_SIZE * 3);
  for (let i = 0; i < MAP_SIZE * MAP_SIZE; i++) {
    const srcTrace = Math.round(traceSignal[i] * 235);
    const rVal = Math.min(255, Math.max(rSvgBuf[i], srcTrace));
    rCombined[i] = rVal;
    packedMasks[i * 3] = rVal;
    packedMasks[i * 3 + 1] = gBuf[i];
    packedMasks[i * 3 + 2] = bBuf[i];
  }

  const masksPath = path.join(BRAIN_OUT_DIR, "cortical-masks.webp");
  await sharp(packedMasks, {
    raw: { width: MAP_SIZE, height: MAP_SIZE, channels: 3 },
  })
    .webp({ quality: 56, effort: 6 })
    .toFile(masksPath);

  // 3. Multi-Scale Sobel Tangent-Space Normal Map (`cortical-normal.webp`)
  const normalPath = path.join(BRAIN_OUT_DIR, "cortical-normal.webp");
  const normalRaw = await buildMultiScaleSobelNormalBuffer(
    gyriLuminance,
    rCombined,
    bBuf,
    MAP_SIZE
  );
  await sharp(normalRaw, {
    raw: { width: MAP_SIZE, height: MAP_SIZE, channels: 3 },
  })
    .webp({ quality: 52, effort: 6 })
    .toFile(normalPath);

  // 4. Split-Hemisphere Gossamer Gyri Canopy (`cloud-canopy.webp`)
  const canopyPath = path.join(BRAIN_OUT_DIR, "cloud-canopy.webp");
  await sharp(Buffer.from(buildSplitCloudCanopySvg(MAP_SIZE)))
    .resize(MAP_SIZE, MAP_SIZE)
    .webp({ quality: 44, alphaQuality: 46, effort: 6 })
    .toFile(canopyPath);

  // 5. 1:1 Stacked 3D Crystal Cyber-Brain Hero Fallbacks (`.avif` + `.webp`) & 800×500 Project Card
  const heroFallbackAvifPath = path.join(BRAIN_OUT_DIR, "hero-fallback.avif");
  const heroFallbackWebpPath = path.join(BRAIN_OUT_DIR, "hero-fallback.webp");
  const projectHeroWebpPath = path.join(PROJECTS_OUT_DIR, "brain_silicon_hero.webp");

  console.log("[generate:brain] Rasterizing 1:1 see-through crystal Cyber-Brain hero reference...");
  const heroRefSize = 960;
  const crystalHero960 = await renderCrystalBrainReferenceRaw(
    heroRefSize,
    packedMasks,
    normalRaw,
    MAP_SIZE
  );

  const projectBackdropSvg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
      <defs>
        <radialGradient id="bg" cx="50%" cy="48%" r="55%">
          <stop offset="0%" stop-color="#22093a" />
          <stop offset="50%" stop-color="#0b0614" />
          <stop offset="100%" stop-color="#030408" />
        </radialGradient>
      </defs>
      <rect width="800" height="500" fill="url(#bg)" />
    </svg>`
  );

  const heroSprite500 = await sharp(crystalHero960, {
    raw: { width: heroRefSize, height: heroRefSize, channels: 4 },
  })
    .trim({ threshold: 4 })
    .resize(740, 460, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  await Promise.all([
    sharp(crystalHero960, { raw: { width: heroRefSize, height: heroRefSize, channels: 4 } })
      .avif({ quality: 46, effort: 6 })
      .toFile(heroFallbackAvifPath),
    sharp(crystalHero960, { raw: { width: heroRefSize, height: heroRefSize, channels: 4 } })
      .resize(768, 768)
      .webp({ quality: 48, alphaQuality: 44, smartSubsample: true, effort: 6 })
      .toFile(heroFallbackWebpPath),
    sharp(projectBackdropSvg)
      .composite([{ input: heroSprite500, left: 30, top: 20 }])
      .webp({ quality: 72, effort: 6 })
      .toFile(projectHeroWebpPath),
  ]);

  // 6. Lazy-streamed 512×512 Silicon Die-Shot Mask & Sobel Normal Maps (never fetched on Hero load)
  console.log("[generate:brain] Synthesizing lazy-streamed neuron die-shot masks & normals...");
  await generateNeuronTextures();

  // Verify individual asset caps & total `public/` payload (< 880 KB; lazy neuron maps < 200 KB)
  const checks: Array<{ filePath: string; maxKb: number }> = [
    { filePath: SOURCE_WEBP_PATH, maxKb: 120 },
    { filePath: HERO_CARD_SOURCE_PATH, maxKb: 120 },
    { filePath: albedoPath, maxKb: 95 },
    { filePath: masksPath, maxKb: 105 },
    { filePath: normalPath, maxKb: 90 },
    { filePath: canopyPath, maxKb: 75 },
    { filePath: heroFallbackAvifPath, maxKb: 55 },
    { filePath: heroFallbackWebpPath, maxKb: 55 },
    { filePath: projectHeroWebpPath, maxKb: 55 },
  ];

  console.log("\n[generate:brain] Cyber-Brain v2 & nano-banana-parallax asset inventory:");
  for (const item of checks) {
    if (!(await fileExists(item.filePath))) continue;
    const info = await stat(item.filePath);
    const kb = info.size / 1024;
    const rel = path.relative(ROOT_DIR, item.filePath).replace(/\\/g, "/");
    console.log(`  • ${rel}: ${kb.toFixed(1)} KB (${info.size} B) [cap < ${item.maxKb} KB]`);
    if (kb >= item.maxKb) {
      throw new Error(`${rel} (${kb.toFixed(1)} KB) exceeded ${item.maxKb} KB cap!`);
    }
  }

  const publicBytes = await sumDirectoryBytes(path.join(ROOT_DIR, "public"));
  const publicKb = publicBytes / 1024;
  console.log(
    `[generate:brain] Total public/ directory footprint: ${publicKb.toFixed(1)} KB (${publicBytes} B) [cap < 880 KB]\n`
  );
  if (publicKb >= 880) {
    throw new Error(`Total public/ size (${publicKb.toFixed(1)} KB) exceeded 880 KB budget!`);
  }
}

main().catch((err) => {
  console.error("[generate:brain] Fatal error:", err);
  process.exitCode = 1;
});
