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
//      • `public/brain/hero-fallback.avif` & `.webp` (<55 KB each, 62° dorsal Cyber-Brain + EEG beam)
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
  BRAIN_WORLD_SPAN,
  CHIPLET_CONTOURS,
  GYRI_CLOUD_NODES,
  INTERPOSER_CONTOURS,
  MEDIAL_RAIL_X,
  TSV_PADS,
  cloudCanopyDomeHeight,
  contourToSvgPath,
  planarToPixel,
  type BrainContourAccent,
  type ClosedBezierContour,
  type Point2D,
} from "../src/components/circuit/brainContours.ts";

const scriptFilename = fileURLToPath(import.meta.url);
const scriptDirname = path.dirname(scriptFilename);
const ROOT_DIR = path.resolve(scriptDirname, "..");
const ASSETS_DIR = path.join(scriptDirname, "assets");
const SOURCE_JPG_PATH = path.join(ASSETS_DIR, "cyber-cortex-source.jpg");
const SOURCE_WEBP_PATH = path.join(ASSETS_DIR, "cyber-cortex-source.webp");
const BRAIN_OUT_DIR = path.join(ROOT_DIR, "public", "brain");
const PROJECTS_OUT_DIR = path.join(ROOT_DIR, "public", "images", "projects");

const MAP_SIZE = 1024;

const CRYSTAL_HEX: Record<BrainContourAccent, string> = {
  primary: "#d97706",
  secondary: "#7e22ce",
  tertiary: "#15803d",
  quaternary: "#cbd5e1",
  quinary: "#b46914",
};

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

      const glossTone = Math.pow(Math.min(1, lum * 1.18), 1.24) * rimSoftGate;
      const isTracePixel = chroma > 0.18;
      rgba[i * 4] = isTracePixel ? Math.round(r * rimSoftGate) : Math.round(glossTone * 218);
      rgba[i * 4 + 1] = isTracePixel ? Math.round(g * rimSoftGate) : Math.round(glossTone * 206);
      rgba[i * 4 + 2] = isTracePixel ? Math.round(b * rimSoftGate) : Math.round(glossTone * 234);
      rgba[i * 4 + 3] = finalAlpha;

      gyriLuminance[i] = lum * polyA * rimSoftGate;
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
        const fold = 0.5 + 0.5 * Math.sin(Math.hypot(sx, sy) * 5.4 + Math.atan2(sy, Math.abs(sx) + 0.1) * 4.0);
        const shade = Math.round((14 + fold * 42) * polyA);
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

  // Striated cerebellar folia ridges inside expanded nestled `brainstem-uplink`
  const cerebellarFolia: string[] = [];
  for (let f = 0; f < 9; f++) {
    const sy = -3.62 - f * 0.072;
    for (const sign of [1, -1] as const) {
      const p1 = planarToPixel(sign * 0.22, sy, size);
      const pMid = planarToPixel(sign * 0.98, sy - 0.06, size);
      const p2 = planarToPixel(sign * (1.66 - f * 0.075), sy - 0.03, size);
      cerebellarFolia.push(
        `<path d="M ${p1[0].toFixed(1)} ${p1[1].toFixed(1)} Q ${pMid[0].toFixed(1)} ${pMid[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}" fill="none" stroke="#d0d0d0" stroke-width="1.35" />`
      );
    }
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

  // Rotated 45° diamond Thalamus Core internal laser lattice
  const [coreCx, coreCy] = planarToPixel(0, 0.04, size);
  const diamondRings = [22, 44, 66, 86]
    .map(
      (rad) =>
        `<polygon points="${coreCx.toFixed(1)},${(coreCy - rad).toFixed(1)} ${(coreCx + rad * 0.95).toFixed(1)},${coreCy.toFixed(1)} ${coreCx.toFixed(1)},${(coreCy + rad).toFixed(1)} ${(coreCx - rad * 0.95).toFixed(1)},${coreCy.toFixed(1)}" fill="none" stroke="#ffffff" stroke-width="1.9" />`
    )
    .join("\n      ");

  const chipletClips = CHIPLET_CONTOURS.map((c) => {
    const rim = contourToSvgPath(c.contour, size);
    const extra =
      c.id === "hub-callosum"
        ? `${diamondRings}\n      <line x1="${(coreCx - 85).toFixed(1)}" y1="${coreCy.toFixed(1)}" x2="${(coreCx + 85).toFixed(1)}" y2="${coreCy.toFixed(1)}" stroke="#ffffff" stroke-width="2.2" />\n      <line x1="${coreCx.toFixed(1)}" y1="${(coreCy - 88).toFixed(1)}" x2="${coreCx.toFixed(1)}" y2="${(coreCy + 88).toFixed(1)}" stroke="#ffffff" stroke-width="2.2" />`
        : c.id === "brainstem-uplink"
          ? cerebellarFolia.join("\n      ")
          : outerGyriArcs.join("\n      ");

    return `<g clip-path="url(#clip-${c.id})">
      ${extra}
      ${arterySvgPaths}
      <path d="${rim}" fill="none" stroke="#cfcfcf" stroke-width="4.2" />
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

  // Twin vertical medial trunk rails (`x = ±0.22`) flanking the open longitudinal fissure
  const [railRxTopX, railTopY] = planarToPixel(MEDIAL_RAIL_X, 3.65, size);
  const [, railCoreTopY] = planarToPixel(MEDIAL_RAIL_X, 1.08, size);
  const [, railCoreBotY] = planarToPixel(MEDIAL_RAIL_X, -1.0, size);
  const [, railBotY] = planarToPixel(MEDIAL_RAIL_X, -3.38, size);
  const [railLxTopX] = planarToPixel(-MEDIAL_RAIL_X, 3.65, size);

  const twinRails = [
    `<line x1="${railRxTopX.toFixed(1)}" y1="${railTopY.toFixed(1)}" x2="${railRxTopX.toFixed(1)}" y2="${railCoreTopY.toFixed(1)}" stroke="#ffffff" stroke-width="2.6" />`,
    `<line x1="${railRxTopX.toFixed(1)}" y1="${railCoreBotY.toFixed(1)}" x2="${railRxTopX.toFixed(1)}" y2="${railBotY.toFixed(1)}" stroke="#ffffff" stroke-width="2.6" />`,
    `<line x1="${railLxTopX.toFixed(1)}" y1="${railTopY.toFixed(1)}" x2="${railLxTopX.toFixed(1)}" y2="${railCoreTopY.toFixed(1)}" stroke="#ffffff" stroke-width="2.6" />`,
    `<line x1="${railLxTopX.toFixed(1)}" y1="${railCoreBotY.toFixed(1)}" x2="${railLxTopX.toFixed(1)}" y2="${railBotY.toFixed(1)}" stroke="#ffffff" stroke-width="2.6" />`,
  ];

  // Intra-hemisphere redistribution buses (strictly unilateral — never crossing sx = 0 except delicate callosal micro-bridges)
  const busPaths = ARTERY_PATHS.map((art) => {
    const d = art.points
      .map(([sx, sy], idx) => {
        const [px, py] = planarToPixel(sx, sy, size);
        return `${idx === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`;
      })
      .join(" ");
    return `<path d="${d}" fill="none" stroke="#e2e2e2" stroke-width="${art.weight === "primary" ? "1.9" : "1.0"}" opacity="0.88" />`;
  }).join("\n    ");

  // Fine cross-callosal micro-bridges feeding the diamond Thalamus Core
  const callosalBridges: string[] = [];
  for (const sy of [-0.42, -0.14, 0.22, 0.5]) {
    const [lx, py] = planarToPixel(-0.98, sy, size);
    const [rx] = planarToPixel(0.98, sy, size);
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
  ${twinRails.join("\n  ")}
  ${callosalBridges.join("\n  ")}
  <g clip-path="url(#clip-split-interposers)">
    ${interACon.map((c) => `<path d="${contourToSvgPath(c.contour, size)}" fill="none" stroke="#d4d4d4" stroke-width="3.6" />`).join("\n    ")}
    ${interBCon.map((c) => `<path d="${contourToSvgPath(c.contour, size)}" fill="none" stroke="#e4e4e4" stroke-width="1.8" stroke-dasharray="9 5" />`).join("\n    ")}
    ${busPaths}
    ${microCollars}
  </g>
</svg>`;
}

// ── Channel B: Pinpoint `1.8px–2.8px` Synaptic Star-Sparks + Diamond Core ──

function buildPinpointSparksChannelBSvg(size = MAP_SIZE): string {
  const [coreCx, coreCy] = planarToPixel(0, 0.04, size);

  // Pinpoint `1.8px–2.8px` star-sparks strictly at trace vertices (ZERO r=13.5px polka-dots!)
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
  <!-- Central Diamond Thalamus Radiant Core Intensity -->
  <polygon
    points="${coreCx.toFixed(1)},${(coreCy - 96).toFixed(1)} ${(coreCx + 92).toFixed(1)},${coreCy.toFixed(1)} ${coreCx.toFixed(1)},${(coreCy + 96).toFixed(1)} ${(coreCx - 92).toFixed(1)},${coreCy.toFixed(1)}"
    fill="url(#thalamusDiamondGlow)"
  />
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

// ── 62° Dorsal Cyber-Brain Hero Fallback & Project Preview Composite ───────

function buildDorsalCyberBrainHeroSvg(
  width: number,
  height: number,
  withVoidBackdrop = false
): string {
  // Sculptural 3/4 oblique perspective (38° pitch, -20° yaw) matching ChipScene!
  const pitch = (38 * Math.PI) / 180;
  const yaw = (-20 * Math.PI) / 180;
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  const camDist = 13.4;
  const targetY = 0.36;
  const fovRad = (41 * Math.PI) / 180;
  const focal = (height * 0.5) / Math.tan(fovRad * 0.5);

  const project3D = (wx: number, wy: number, wz: number): Point2D => {
    const dy = wy - targetY;
    const rx = wx * cosY - wz * sinY;
    const rz = wx * sinY + wz * cosY;
    const cy = dy * cosP - rz * sinP;
    const cz = dy * sinP + rz * cosP + camDist;
    const scale = focal / Math.max(1.0, cz);
    return [width * 0.5 + rx * scale, height * 0.5 - cy * scale];
  };

  const projectContourAtY = (
    contour: ClosedBezierContour,
    wy: number,
    domeScale = 0
  ): string => {
    const pts = contour.points.map(([sx, sy]) => {
      const lift = domeScale > 0 ? cloudCanopyDomeHeight(sx, sy) * domeScale : 0;
      return project3D(sx, wy + lift, -sy);
    });
    return (
      pts
        .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
        .join(" ") + " Z"
    );
  };

  // Plane 0: Technical Oscillograph Blueprint Coordinate Grid
  const gridLines: string[] = [];
  const gridStep = Math.round(width / 20);
  for (let gx = gridStep; gx < width; gx += gridStep) {
    gridLines.push(
      `<line x1="${gx}" y1="0" x2="${gx}" y2="${height}" stroke="#7c90a6" stroke-width="0.6" stroke-opacity="0.08" />`
    );
  }
  for (let gy = gridStep; gy < height; gy += gridStep) {
    gridLines.push(
      `<line x1="0" y1="${gy}" x2="${width}" y2="${gy}" stroke="#7c90a6" stroke-width="0.6" stroke-opacity="0.08" />`
    );
  }

  // Plane 2: Glowing Horizontal EEG / Audio-Oscilloscope Horizon Beam
  const eegY = height * 0.5;
  const eegPrimaryPts: string[] = [];
  const eegHarmonicPts: string[] = [];
  const eegSamples = 180;
  for (let i = 0; i <= eegSamples; i++) {
    const u = i / eegSamples;
    const x = u * width;
    const centered = (u - 0.5) * 2; // -1 .. +1
    const bell = Math.exp(-centered * centered * 4.2);
    const coreSpike = Math.exp(-centered * centered * 48.0);
    const yOff1 =
      (Math.sin(centered * 26.0) * 18 +
        Math.sin(centered * 61.0) * 11 * bell +
        Math.cos(centered * 97.0) * 16 * coreSpike) *
      (0.18 + 0.82 * bell);
    const yOff2 =
      (Math.cos(centered * 31.0) * 13 + Math.sin(centered * 79.0) * 9 * bell) *
      (0.15 + 0.85 * bell);
    eegPrimaryPts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${(eegY + yOff1).toFixed(1)}`);
    eegHarmonicPts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${(eegY + yOff2).toFixed(1)}`);
  }

  const yDieTop = 0.14;

  // Sort 10 chiplets back-to-front
  const sortedChiplets = [...CHIPLET_CONTOURS].sort(
    (a, b) => b.centroid[1] - a.centroid[1]
  );

  const chipletSvg = sortedChiplets
    .map((c) => {
      const hex = CRYSTAL_HEX[c.accent];
      const lift = c.id === "brainstem-uplink" ? -0.22 : 0;
      const basePoly = projectContourAtY(c.contour, lift - 0.14, 1.0);
      const topPoly = projectContourAtY(c.contour, lift + yDieTop, 1.0);
      const isCore = c.id === "hub-callosum";
      return `<g>
      <path d="${basePoly}" fill="#05060d" stroke="${hex}" stroke-opacity="0.22" stroke-width="0.9" />
      <path d="${topPoly}" fill="${isCore ? "url(#coreDiamondFill)" : "url(#obsidianDie)"}" stroke="${hex}" stroke-opacity="${isCore ? "0.9" : "0.62"}" stroke-width="${isCore ? "1.6" : "1.15"}" />
    </g>`;
    })
    .join("\n    ");

  // Twin dome-conforming medial fissure trunk rails
  const twinRailSvg: string[] = [];
  for (const sign of [-1, 1] as const) {
    const r1 = project3D(sign * MEDIAL_RAIL_X, cloudCanopyDomeHeight(MEDIAL_RAIL_X, 3.45) + 0.09, -3.45);
    const r2 = project3D(sign * MEDIAL_RAIL_X, cloudCanopyDomeHeight(MEDIAL_RAIL_X, 1.12) + 0.09, -1.12);
    const r3 = project3D(sign * MEDIAL_RAIL_X, cloudCanopyDomeHeight(MEDIAL_RAIL_X, -1.06) + 0.09, 1.06);
    const r4 = project3D(sign * MEDIAL_RAIL_X, cloudCanopyDomeHeight(MEDIAL_RAIL_X, -3.35) + 0.09, 3.35);
    twinRailSvg.push(
      `<line x1="${r1[0].toFixed(1)}" y1="${r1[1].toFixed(1)}" x2="${r2[0].toFixed(1)}" y2="${r2[1].toFixed(1)}" stroke="#6b21a8" stroke-width="1.35" stroke-opacity="0.64" />`,
      `<line x1="${r3[0].toFixed(1)}" y1="${r3[1].toFixed(1)}" x2="${r4[0].toFixed(1)}" y2="${r4[1].toFixed(1)}" stroke="#6b21a8" stroke-width="1.35" stroke-opacity="0.64" />`
    );
  }

  // 45° PCB Arteries projected onto full 3D cranial dome
  const arteryLines = ARTERY_PATHS.map((art) => {
    const hex = CRYSTAL_HEX[art.accent];
    const d = art.points
      .map(([sx, sy], idx) => {
        const yOff = sy < -3.48 ? -0.22 : 0;
        const p = project3D(sx, yDieTop + yOff + cloudCanopyDomeHeight(sx, sy), -sy);
        return `${idx === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
      })
      .join(" ");
    return `<path d="${d}" fill="none" stroke="${hex}" stroke-width="${art.weight === "primary" ? "1.3" : "0.7"}" stroke-opacity="0.78" />`;
  }).join("\n    ");

  // Flush translucent crystal rims + sparse jewel-toned synaptic glints
  const splitInterRims = INTERPOSER_CONTOURS.filter((c) => c.tier === "A")
    .map(
      (c, idx) =>
        `<path d="${projectContourAtY(c.contour, 0.08, 1.02)}" fill="url(#splitGlass)" stroke="${idx % 2 === 0 ? "#15803d" : "#7e22ce"}" stroke-width="0.85" stroke-opacity="0.22" />`
    )
    .join("\n    ");

  const cloudPoints = GYRI_CLOUD_NODES.map((n, idx) => {
    if (n.coreProximity > 0.82 || idx % 3 !== 0) return "";
    const p = project3D(n.position[0], n.position[1] + 0.08, n.position[2]);
    const hex = spectralNodeHex(n.coreProximity);
    const r = (1.05 * n.scale).toFixed(2);
    return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}" fill="${hex}" fill-opacity="0.78" />`;
  })
    .filter(Boolean)
    .join("\n      ");

  const gemSaddleY = cloudCanopyDomeHeight(0, 0.04) + 0.14;
  const coreCenter2D = project3D(0, gemSaddleY + 0.06, -0.04);
  const gemOuter = [0, 1, 2, 3, 4, 5, 6, 7]
    .map((k) => {
      const a = (k / 8) * Math.PI * 2;
      const diagBoost = 1 - 0.14 * Math.abs(Math.sin(a * 2));
      const p = project3D(
        Math.cos(a) * 0.44 * diagBoost,
        gemSaddleY,
        -0.04 + Math.sin(a) * 0.46 * diagBoost
      );
      return `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
    })
    .join(" ");
  const gemTable = [0, 1, 2, 3, 4, 5, 6, 7]
    .map((k) => {
      const a = (k / 8) * Math.PI * 2;
      const diagBoost = 1 - 0.14 * Math.abs(Math.sin(a * 2));
      const p = project3D(
        Math.cos(a) * 0.2 * diagBoost,
        gemSaddleY + 0.11,
        -0.04 + Math.sin(a) * 0.21 * diagBoost
      );
      return `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
    })
    .join(" ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <radialGradient id="voidBackdrop" cx="50%" cy="48%" r="54%">
      <stop offset="0%" stop-color="#22093a" />
      <stop offset="46%" stop-color="#0b0614" />
      <stop offset="100%" stop-color="#030408" />
    </radialGradient>
    <radialGradient id="coreBurst" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.88" />
      <stop offset="28%" stop-color="#6b21a8" stop-opacity="0.72" />
      <stop offset="62%" stop-color="#140724" stop-opacity="0.48" />
      <stop offset="100%" stop-color="#030408" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="obsidianDie" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1b1726" />
      <stop offset="45%" stop-color="#080a10" />
      <stop offset="100%" stop-color="#030407" />
    </linearGradient>
    <radialGradient id="coreDiamondFill" cx="50%" cy="50%" r="60%">
      <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.52" />
      <stop offset="52%" stop-color="#6b21a8" stop-opacity="0.48" />
      <stop offset="100%" stop-color="#140724" stop-opacity="0.96" />
    </radialGradient>
    <linearGradient id="splitGlass" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#15803d" stop-opacity="0.11" />
      <stop offset="100%" stop-color="#6b21a8" stop-opacity="0.11" />
    </linearGradient>
    <linearGradient id="eegGrad" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#030408" stop-opacity="0" />
      <stop offset="18%" stop-color="#15803d" stop-opacity="0.82" />
      <stop offset="48%" stop-color="#fbbf24" stop-opacity="0.98" />
      <stop offset="52%" stop-color="#d97706" stop-opacity="0.95" />
      <stop offset="82%" stop-color="#7e22ce" stop-opacity="0.82" />
      <stop offset="100%" stop-color="#030408" stop-opacity="0" />
    </linearGradient>
    <filter id="neonGlow" x="-15%" y="-15%" width="130%" height="130%">
      <feGaussianBlur stdDeviation="2.8" result="b" />
      <feMerge>
        <feMergeNode in="b" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>

  ${withVoidBackdrop ? `<rect width="${width}" height="${height}" fill="url(#voidBackdrop)" />` : ""}

  <!-- Plane 0: Oscillograph Coordinate Grid -->
  <g id="oscillograph-grid">
    ${gridLines.join("\n    ")}
  </g>

  <!-- Plane 2: Horizontal EEG Horizon Waveform -->
  <g id="eeg-horizon-beam" filter="url(#neonGlow)">
    <path d="${eegHarmonicPts.join(" ")}" fill="none" stroke="#7e22ce" stroke-width="1.35" stroke-opacity="0.58" />
    <path d="${eegPrimaryPts.join(" ")}" fill="none" stroke="url(#eegGrad)" stroke-width="2.1" />
  </g>

  <!-- Stratum 0: 10 Scalloped Cortical + Brainstem Silicon Chiplets -->
  <g id="cyber-chiplets">
    ${chipletSvg}
    ${twinRailSvg.join("\n    ")}
    ${arteryLines}
  </g>

  <!-- Black-Opal Silicon Faceted Gem + Contained Purple & 22k Bronze-Gold Spark -->
  <g id="black-opal-faceted-gem">
    <polygon points="${gemOuter}" fill="#0a0714" stroke="#6b21a8" stroke-width="1.3" stroke-opacity="0.82" />
    <polygon points="${gemTable}" fill="url(#coreDiamondFill)" stroke="#d97706" stroke-width="0.95" stroke-opacity="0.78" />
    <circle cx="${coreCenter2D[0].toFixed(1)}" cy="${coreCenter2D[1].toFixed(1)}" r="${(height * 0.045).toFixed(1)}" fill="url(#coreBurst)" />
  </g>

  <!-- Split-Hemisphere Glass Interposers -->
  <g id="split-interposers">
    ${splitInterRims}
  </g>

  <!-- Sparse Jewel-Toned Synaptic Glints -->
  <g id="gyri-point-cloud" filter="url(#neonGlow)">
    ${cloudPoints}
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

  // 5. 62° Dorsal Cyber-Brain Hero Fallbacks (`.avif` + `.webp`) & 800×500 Project Card
  const heroFallbackAvifPath = path.join(BRAIN_OUT_DIR, "hero-fallback.avif");
  const heroFallbackWebpPath = path.join(BRAIN_OUT_DIR, "hero-fallback.webp");
  const projectHeroWebpPath = path.join(PROJECTS_OUT_DIR, "brain_silicon_hero.webp");

  const heroSvg1280 = Buffer.from(buildDorsalCyberBrainHeroSvg(1280, 800, false));
  const heroSvg800 = Buffer.from(buildDorsalCyberBrainHeroSvg(800, 500, true));

  await Promise.all([
    sharp(heroSvg1280)
      .resize(1280, 800, { fit: "cover" })
      .avif({ quality: 44, effort: 6 })
      .toFile(heroFallbackAvifPath),
    sharp(heroSvg1280)
      .resize(1024, 640, { fit: "cover" })
      .webp({ quality: 48, alphaQuality: 32, smartSubsample: true, effort: 6 })
      .toFile(heroFallbackWebpPath),
    sharp(heroSvg800)
      .resize(800, 500, { fit: "cover" })
      .webp({ quality: 68, effort: 6 })
      .toFile(projectHeroWebpPath),
  ]);

  // 6. Lazy-streamed 512×512 Silicon Die-Shot Mask & Sobel Normal Maps (never fetched on Hero load)
  console.log("[generate:brain] Synthesizing lazy-streamed neuron die-shot masks & normals...");
  await generateNeuronTextures();

  // Verify individual asset caps & total `public/` payload (< 880 KB; lazy neuron maps < 200 KB)
  const checks: Array<{ filePath: string; maxKb: number }> = [
    { filePath: SOURCE_WEBP_PATH, maxKb: 120 },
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
