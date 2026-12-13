// ── Silicon Die-Shot Lithography Mask & Sobel Normal Map Generator ─────────
// Emits 4 compact (< 28 KB each) 512x512 RGB WebP pairs under `public/brain/neurons/`:
//   • photonic-switch-{mask,normal}.webp
//   • cowos-accelerator-{mask,normal}.webp
//   • npu-signal-{mask,normal}.webp
//   • rt-vcache-{mask,normal}.webp
//   • ouroboros-cpu-{mask,normal}.webp
// None of these assets are fetched at scrollY = 0; they stream lazily on scroll.

import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const MAP_SIZE = 512;

export type NeuronTextureFamily =
  | "photonic-switch"
  | "cowos-accelerator"
  | "npu-signal"
  | "rt-vcache"
  | "ouroboros-cpu";

interface FamilyChannels {
  rHeightSvg: string; // Primary raised blocks / compute cells
  gTraceSvg: string;  // Fine lithography bus lines & micro-pads
  bSparkSvg: string;  // Pinpoint laser/via junction glints
}

function wrapSvg(body: string, size = MAP_SIZE): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#000000" />
  ${body}
</svg>`;
}

function buildPhotonicSwitchFamily(s = MAP_SIZE): FamilyChannels {
  const c = s * 0.5;
  const rParts: string[] = [
    `<rect x="14" y="14" width="${s - 28}" height="${s - 28}" rx="28" fill="none" stroke="#909090" stroke-width="5" />`,
    `<polygon points="${c},56 ${s - 56},${c} ${c},${s - 56} 56,${c}" fill="#6e6e6e" stroke="#e8e8e8" stroke-width="4" />`,
    `<circle cx="${c}" cy="${c}" r="142" fill="none" stroke="#dcdcdc" stroke-width="6" />`,
    `<circle cx="${c}" cy="${c}" r="102" fill="none" stroke="#ffffff" stroke-width="5" />`,
    `<circle cx="${c}" cy="${c}" r="60" fill="none" stroke="#cfcfcf" stroke-width="4" />`,
  ];
  for (let i = -3; i <= 3; i++) {
    const off = c + i * 26;
    rParts.push(
      `<line x1="88" y1="${off}" x2="${s - 88}" y2="${off}" stroke="#a8a8a8" stroke-width="2.2" />`,
      `<line x1="${off}" y1="88" x2="${off}" y2="${s - 88}" stroke="#a8a8a8" stroke-width="2.2" />`
    );
  }

  const gParts: string[] = [];
  const bParts: string[] = [];
  for (let ring = 0; ring < 16; ring++) {
    const a = (ring / 16) * Math.PI * 2;
    const x1 = c + Math.cos(a) * 66;
    const y1 = c + Math.sin(a) * 66;
    const x2 = c + Math.cos(a) * 224;
    const y2 = c + Math.sin(a) * 224;
    gParts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#d4d4d4" stroke-width="2" />`);
    bParts.push(`<circle cx="${(c + Math.cos(a) * 142).toFixed(1)}" cy="${(c + Math.sin(a) * 142).toFixed(1)}" r="3.4" fill="#ffffff" />`);
  }
  // Cardinal waveguide grating pad banks
  for (const [bx, by, w, h] of [
    [c - 64, 24, 128, 36],
    [c - 64, s - 60, 128, 36],
    [24, c - 64, 36, 128],
    [s - 60, c - 64, 36, 128],
  ] as const) {
    gParts.push(`<rect x="${bx}" y="${by}" width="${w}" height="${h}" rx="6" fill="none" stroke="#ffffff" stroke-width="2" />`);
    for (let k = 0; k < 6; k++) {
      const px = w > h ? bx + 12 + k * 20 : bx + 8;
      const py = w > h ? by + 8 : by + 12 + k * 20;
      gParts.push(`<rect x="${px}" y="${py}" width="${w > h ? 8 : 20}" height="${w > h ? 20 : 8}" fill="#cfcfcf" />`);
      bParts.push(`<circle cx="${px + 4}" cy="${py + 4}" r="2.2" fill="#e8e8e8" />`);
    }
  }
  // Pin-1 fiducial mark
  bParts.push(`<polygon points="28,28 54,28 28,54" fill="#ffffff" />`);

  return {
    rHeightSvg: wrapSvg(rParts.join("\n  "), s),
    gTraceSvg: wrapSvg(gParts.join("\n  "), s),
    bSparkSvg: wrapSvg(bParts.join("\n  "), s),
  };
}

function buildCowosAcceleratorFamily(s = MAP_SIZE): FamilyChannels {
  const rParts: string[] = [
    `<rect x="16" y="16" width="${s - 32}" height="${s - 32}" rx="18" fill="none" stroke="#a0a0a0" stroke-width="4" />`,
    // Central L2 SRAM & NV-HBI bridge spine
    `<rect x="${s * 0.5 - 24}" y="42" width="48" height="${s - 84}" rx="6" fill="#9a9a9a" stroke="#ffffff" stroke-width="2.5" />`,
  ];
  const gParts: string[] = [];
  const bParts: string[] = [`<polygon points="26,26 52,26 26,52" fill="#ffffff" />`];

  // Dual-reticle systolic SM sub-blocks (left & right halves)
  for (const xBase of [52, s * 0.5 + 38]) {
    const cols = 4;
    const rows = 6;
    const bw = 38;
    const bh = 54;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = xBase + c * (bw + 8);
        const by = 52 + r * (bh + 14);
        rParts.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="4" fill="#b8b8b8" stroke="#ffffff" stroke-width="1.6" />`);
        gParts.push(
          `<rect x="${bx + 6}" y="${by + 6}" width="${bw - 12}" height="${bh - 12}" fill="none" stroke="#c8c8c8" stroke-width="1.2" />`,
          `<line x1="${bx}" y1="${by + bh * 0.5}" x2="${bx + bw}" y2="${by + bh * 0.5}" stroke="#e2e2e2" stroke-width="1.1" />`
        );
        if ((r + c) % 2 === 0) {
          bParts.push(`<circle cx="${bx + bw * 0.5}" cy="${by + bh * 0.5}" r="2.2" fill="#ffffff" />`);
        }
      }
    }
  }

  // Horizontal NV-HBI & HBM PHY buses across the central spine & outer edges
  for (let i = 0; i < 18; i++) {
    const y = 52 + i * 24;
    gParts.push(`<line x1="26" y1="${y}" x2="${s - 26}" y2="${y}" stroke="#dcdcdc" stroke-width="1.5" />`);
    bParts.push(`<circle cx="${s * 0.5}" cy="${y}" r="2.3" fill="#e6e6e6" />`);
  }

  return {
    rHeightSvg: wrapSvg(rParts.join("\n  "), s),
    gTraceSvg: wrapSvg(gParts.join("\n  "), s),
    bSparkSvg: wrapSvg(bParts.join("\n  "), s),
  };
}

function buildNpuSignalFamily(s = MAP_SIZE): FamilyChannels {
  const rParts: string[] = [
    `<rect x="16" y="16" width="${s - 32}" height="${s - 32}" rx="20" fill="none" stroke="#a0a0a0" stroke-width="4" />`,
  ];
  const gParts: string[] = [];
  const bParts: string[] = [`<polygon points="28,28 52,28 28,52" fill="#ffffff" />`];

  // 4x4 Systolic MAC Matrix Cells
  const gridPad = 68;
  const cellPitch = (s - gridPad * 2) / 4;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = gridPad + col * cellPitch + 6;
      const cy = gridPad + row * cellPitch + 6;
      const cw = cellPitch - 12;
      rParts.push(`<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="${cw.toFixed(1)}" height="${cw.toFixed(1)}" rx="6" fill="#b4b4b4" stroke="#ffffff" stroke-width="2" />`);
      // Internal 3x3 GAAFET gate comb tracks
      for (let sub = 1; sub <= 3; sub++) {
        const lx = cx + (cw * sub) / 4;
        gParts.push(`<line x1="${lx.toFixed(1)}" y1="${(cy + 6).toFixed(1)}" x2="${lx.toFixed(1)}" y2="${(cy + cw - 6).toFixed(1)}" stroke="#e0e0e0" stroke-width="1.4" />`);
      }
      bParts.push(`<circle cx="${(cx + cw * 0.5).toFixed(1)}" cy="${(cy + cw * 0.5).toFixed(1)}" r="2.8" fill="#ffffff" />`);
    }
  }

  // Symmetric H-Tree Clock Distribution Lines
  const mid = s * 0.5;
  gParts.push(
    `<line x1="${mid - 110}" y1="${mid}" x2="${mid + 110}" y2="${mid}" stroke="#ffffff" stroke-width="2.8" />`,
    `<line x1="${mid - 110}" y1="${mid - 110}" x2="${mid - 110}" y2="${mid + 110}" stroke="#ffffff" stroke-width="2.4" />`,
    `<line x1="${mid + 110}" y1="${mid - 110}" x2="${mid + 110}" y2="${mid + 110}" stroke="#ffffff" stroke-width="2.4" />`
  );

  // Perimeter SerDes differential lanes
  for (let k = 0; k < 12; k++) {
    const pos = 74 + k * 33;
    gParts.push(
      `<line x1="${pos}" y1="22" x2="${pos}" y2="56" stroke="#cfcfcf" stroke-width="1.8" />`,
      `<line x1="${pos}" y1="${s - 56}" x2="${pos}" y2="${s - 22}" stroke="#cfcfcf" stroke-width="1.8" />`
    );
  }

  return {
    rHeightSvg: wrapSvg(rParts.join("\n  "), s),
    gTraceSvg: wrapSvg(gParts.join("\n  "), s),
    bSparkSvg: wrapSvg(bParts.join("\n  "), s),
  };
}

function buildRtVcacheFamily(s = MAP_SIZE): FamilyChannels {
  const c = s * 0.5;
  const rParts: string[] = [
    `<circle cx="${c}" cy="${c}" r="228" fill="none" stroke="#b0b0b0" stroke-width="5" />`,
    `<circle cx="${c}" cy="${c}" r="76" fill="#9a9a9a" stroke="#ffffff" stroke-width="4" />`,
  ];
  const gParts: string[] = [];
  const bParts: string[] = [`<circle cx="${c}" cy="${c}" r="5" fill="#ffffff" />`];

  // 12 Radial BVH Shader Sectors + Checkerboard 3D V-Cache Banks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x1 = c + Math.cos(a) * 90;
    const y1 = c + Math.sin(a) * 90;
    const x2 = c + Math.cos(a) * 206;
    const y2 = c + Math.sin(a) * 206;
    rParts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#e4e4e4" stroke-width="12" stroke-linecap="round" />`);
    gParts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#ffffff" stroke-width="2.4" />`);
    bParts.push(
      `<circle cx="${(c + Math.cos(a) * 148).toFixed(1)}" cy="${(c + Math.sin(a) * 148).toFixed(1)}" r="3.1" fill="#ffffff" />`,
      `<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="2.6" fill="#e0e0e0" />`
    );
  }

  for (const r of [118, 152, 188, 214]) {
    gParts.push(`<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#cfcfcf" stroke-width="1.6" stroke-dasharray="10 6" />`);
  }

  return {
    rHeightSvg: wrapSvg(rParts.join("\n  "), s),
    gTraceSvg: wrapSvg(gParts.join("\n  "), s),
    bSparkSvg: wrapSvg(bParts.join("\n  "), s),
  };
}

function buildOuroborosCpuFamily(s = MAP_SIZE): FamilyChannels {
  const c = s * 0.5;
  const rParts: string[] = [
    // Outer LGA CPU package bezel + stepped IHS rim + E/W IHS ear tabs
    `<rect x="16" y="16" width="${s - 32}" height="${s - 32}" rx="26" fill="none" stroke="#969696" stroke-width="5" />`,
    `<rect x="54" y="54" width="${s - 108}" height="${s - 108}" rx="34" fill="none" stroke="#dcdcdc" stroke-width="4" />`,
    `<rect x="34" y="${c - 64}" width="22" height="128" rx="4" fill="#a0a0a0" />`,
    `<rect x="${s - 56}" y="${c - 64}" width="22" height="128" rx="4" fill="#a0a0a0" />`,
    // Bi-hemispheric miniature cerebral cortex relief with open central longitudinal fissure
    `<path d="M ${c - 12} 128 C ${c - 58} 122, ${c - 108} 152, ${c - 118} 204 C ${c - 134} 248, ${c - 126} 308, ${c - 98} 348 C ${c - 72} 378, ${c - 34} 382, ${c - 12} 368 Z" fill="#9a9a9a" stroke="#ffffff" stroke-width="4" />`,
    `<path d="M ${c + 12} 128 C ${c + 58} 122, ${c + 108} 152, ${c + 118} 204 C ${c + 134} 248, ${c + 126} 308, ${c + 98} 348 C ${c + 72} 378, ${c + 34} 382, ${c + 12} 368 Z" fill="#9a9a9a" stroke="#ffffff" stroke-width="4" />`,
    // Tucked posterior striated mini-cerebellum
    `<ellipse cx="${c}" cy="390" rx="58" ry="22" fill="#828282" stroke="#e4e4e4" stroke-width="3" />`,
  ];

  // Curved internal gyral ridge arcs across both mini-hemispheres
  for (const sign of [-1, 1] as const) {
    for (let g = 0; g < 4; g++) {
      const yOff = 166 + g * 50;
      const xIn = c + sign * 24;
      const xOut = c + sign * (96 - g * 6);
      rParts.push(
        `<path d="M ${xIn} ${yOff} Q ${c + sign * 64} ${yOff - 16} ${xOut} ${yOff + 10}" fill="none" stroke="#e8e8e8" stroke-width="3" stroke-linecap="round" />`
      );
    }
  }

  const gParts: string[] = [];
  const bParts: string[] = [
    // Prominent Pin-1 fiducial triangle at NW corner + central thalamic spark ring
    `<polygon points="28,28 62,28 28,62" fill="#ffffff" />`,
    `<circle cx="${c}" cy="${c - 8}" r="14" fill="none" stroke="#ffffff" stroke-width="2.5" />`,
  ];

  // 45° radial PCB bus traces fanning from mini-brain to 4 cardinal quad-channel LGA pad banks
  for (const [bx, by, w, h] of [
    [c - 92, 22, 184, 24],
    [c - 92, s - 46, 184, 24],
    [22, c - 92, 24, 184],
    [s - 46, c - 92, 24, 184],
  ] as const) {
    gParts.push(`<rect x="${bx}" y="${by}" width="${w}" height="${h}" rx="4" fill="none" stroke="#e0e0e0" stroke-width="2" />`);
    for (let k = 0; k < 8; k++) {
      const px = w > h ? bx + 12 + k * 22 : bx + 5;
      const py = w > h ? by + 5 : by + 12 + k * 22;
      gParts.push(`<rect x="${px}" y="${py}" width="${w > h ? 10 : 14}" height="${w > h ? 14 : 10}" fill="#dcdcdc" />`);
      bParts.push(`<circle cx="${px + 5}" cy="${py + 5}" r="2.1" fill="#ffffff" />`);
    }
  }

  // Radial 45° bus arteries & gyral synaptic sparks
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x1 = c + Math.cos(a) * 96;
    const y1 = c + Math.sin(a) * 116;
    const x2 = c + Math.cos(a) * 212;
    const y2 = c + Math.sin(a) * 212;
    gParts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#e4e4e4" stroke-width="1.8" />`);
    bParts.push(`<circle cx="${(c + Math.cos(a) * 154).toFixed(1)}" cy="${(c + Math.sin(a) * 164).toFixed(1)}" r="2.5" fill="#ffffff" />`);
  }

  for (const sign of [-1, 1] as const) {
    for (let g = 0; g < 4; g++) {
      const sy = 164 + g * 50;
      const sx = c + sign * (52 + (g % 2) * 22);
      gParts.push(
        `<line x1="${c + sign * 18}" y1="${sy}" x2="${c + sign * 86}" y2="${sy + 8}" stroke="#ffffff" stroke-width="1.8" />`
      );
      bParts.push(`<circle cx="${sx}" cy="${sy}" r="2.8" fill="#ffffff" />`);
    }
  }

  return {
    rHeightSvg: wrapSvg(rParts.join("\n  "), s),
    gTraceSvg: wrapSvg(gParts.join("\n  "), s),
    bSparkSvg: wrapSvg(bParts.join("\n  "), s),
  };
}

function buildSobelNormalBuffer(heightBuf: Buffer, size = MAP_SIZE): Buffer {
  const normalRgb = Buffer.alloc(size * size * 3);
  const strength = 2.4;
  const sample = (x: number, y: number): number => {
    const cx = Math.max(0, Math.min(size - 1, x));
    const cy = Math.max(0, Math.min(size - 1, y));
    return heightBuf[cy * size + cx] / 255;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);
      const nx = -dX * strength;
      const ny = dY * strength;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);

      const outIdx = (y * size + x) * 3;
      normalRgb[outIdx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      normalRgb[outIdx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      normalRgb[outIdx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
    }
  }
  return normalRgb;
}

export async function generateNeuronTextures(): Promise<void> {
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const outDir = path.resolve(scriptDir, "..", "public", "brain", "neurons");
  await mkdir(outDir, { recursive: true });

  const families: Array<{
    name: NeuronTextureFamily;
    channels: FamilyChannels;
  }> = [
    { name: "photonic-switch", channels: buildPhotonicSwitchFamily(MAP_SIZE) },
    { name: "cowos-accelerator", channels: buildCowosAcceleratorFamily(MAP_SIZE) },
    { name: "npu-signal", channels: buildNpuSignalFamily(MAP_SIZE) },
    { name: "rt-vcache", channels: buildRtVcacheFamily(MAP_SIZE) },
    { name: "ouroboros-cpu", channels: buildOuroborosCpuFamily(MAP_SIZE) },
  ];

  for (const fam of families) {
    const [rBuf, gBuf, bBuf] = await Promise.all([
      sharp(Buffer.from(fam.channels.rHeightSvg))
        .resize(MAP_SIZE, MAP_SIZE)
        .greyscale()
        .raw()
        .toBuffer(),
      sharp(Buffer.from(fam.channels.gTraceSvg))
        .resize(MAP_SIZE, MAP_SIZE)
        .greyscale()
        .raw()
        .toBuffer(),
      sharp(Buffer.from(fam.channels.bSparkSvg))
        .resize(MAP_SIZE, MAP_SIZE)
        .greyscale()
        .raw()
        .toBuffer(),
    ]);

    const packedMask = Buffer.alloc(MAP_SIZE * MAP_SIZE * 3);
    const heightField = Buffer.alloc(MAP_SIZE * MAP_SIZE);
    for (let i = 0; i < MAP_SIZE * MAP_SIZE; i++) {
      packedMask[i * 3] = rBuf[i];
      packedMask[i * 3 + 1] = gBuf[i];
      packedMask[i * 3 + 2] = bBuf[i];
      // Combine raised blocks + etched trace grooves for rich Sobel surface normal
      heightField[i] = Math.max(
        0,
        Math.min(255, Math.round(rBuf[i] * 0.72 - gBuf[i] * 0.24 + bBuf[i] * 0.14 + 32))
      );
    }

    const blurredHeight = await sharp(heightField, {
      raw: { width: MAP_SIZE, height: MAP_SIZE, channels: 1 },
    })
      .blur(1.25)
      .raw()
      .toBuffer();

    const normalBuf = buildSobelNormalBuffer(blurredHeight, MAP_SIZE);

    const maskPath = path.join(outDir, `${fam.name}-mask.webp`);
    const normalPath = path.join(outDir, `${fam.name}-normal.webp`);

    await Promise.all([
      sharp(packedMask, {
        raw: { width: MAP_SIZE, height: MAP_SIZE, channels: 3 },
      })
        .webp({ quality: 56, effort: 6 })
        .toFile(maskPath),
      sharp(normalBuf, {
        raw: { width: MAP_SIZE, height: MAP_SIZE, channels: 3 },
      })
        .webp({ quality: 34, effort: 6 })
        .toFile(normalPath),
    ]);

    const [maskStat, normalStat] = await Promise.all([stat(maskPath), stat(normalPath)]);
    const maskKb = maskStat.size / 1024;
    const normalKb = normalStat.size / 1024;
    console.log(
      `  • public/brain/neurons/${fam.name}-{mask,normal}.webp: ${maskKb.toFixed(1)} KB / ${normalKb.toFixed(1)} KB`
    );
    if (maskKb >= 30 || normalKb >= 30) {
      throw new Error(`${fam.name} exceeded 30 KB cap (${maskKb.toFixed(1)} / ${normalKb.toFixed(1)} KB)`);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  generateNeuronTextures().catch((err) => {
    console.error("[generate:neurons] Fatal error:", err);
    process.exitCode = 1;
  });
}
