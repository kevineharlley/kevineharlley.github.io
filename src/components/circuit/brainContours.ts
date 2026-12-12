// ── Anatomical Cyber-Brain v3: Bi-Hemispheric Crystal Cortex & Tucked Cerebellum ──
// Pure zero-dependency TypeScript geometry module shared 1:1 between:
//   1. Node asset slicing & synthesis (`scripts/generate-brain-layers.ts`)
//   2. R3F 3D Sculpted Crystal Cortex & Volumetric Gyri Cloud (`BrainSiliconStack.tsx`)
//
// Planar coordinate space: (sx, sy) ∈ [-BRAIN_HALF_EXTENT, +BRAIN_HALF_EXTENT]² = [-5, +5]²
//   • +sx = Right cerebral hemisphere, -sx = Left cerebral hemisphere
//   • +sy = Anterior (frontal pole, world -Z), -sy = Posterior (occipital/cerebellum, world +Z)
//   • UV mapping: u = (sx + 5) / 10, v = (sy + 5) / 10
//   • SVG 1024×1024 mapping: px = ((sx + 5) / 10) * size, py = ((5 - sy) / 10) * size

export type BrainContourDomainId = "frontal" | "parietal" | "temporal" | "occipital" | "hub";
export type BrainContourAccent = "primary" | "secondary" | "tertiary" | "quaternary" | "quinary";

export type Point2D = [number, number];

export interface CubicBezierSegment {
  cp1: Point2D;
  cp2: Point2D;
  to: Point2D;
}

export interface ClosedBezierContour {
  start: Point2D;
  segments: CubicBezierSegment[];
  /** Dense polyline samples along the smoothed contour (CCW winding). */
  points: Point2D[];
}

export interface ChipletContourSpec {
  id: "left-cortex" | "right-cortex" | "cerebellum";
  domainId: BrainContourDomainId;
  domainIndex: 0 | 1 | 2 | 3 | 4;
  accent: BrainContourAccent;
  accentIndex: 0 | 1 | 2 | 3 | 4;
  hemisphere: "left" | "right" | "center";
  centroid: Point2D;
  contour: ClosedBezierContour;
}

export interface InterposerContourSpec {
  id:
    | "interposerA-left"
    | "interposerA-right"
    | "interposerB-left"
    | "interposerB-right";
  tier: "A" | "B";
  hemisphere: "left" | "right";
  /** Differential parallax plane multiplier (0.95x for A, 1.20x for B). */
  planeMultiplier: number;
  baseElevation: number;
  thickness: number;
  contour: ClosedBezierContour;
}

export interface TsvPadSpec {
  id: number;
  /** Planar coordinates in [-5, +5]² */
  sx: number;
  sy: number;
  /** 3D world coordinates when rotated -90° around X: x = sx, z = -sy */
  x: number;
  z: number;
  chipletId: string;
  domainId: BrainContourDomainId;
  domainIndex: 0 | 1 | 2 | 3 | 4;
  accent: BrainContourAccent;
  accentIndex: 0 | 1 | 2 | 3 | 4;
  isCoreVertex: boolean;
}

export interface ArteryPathSpec {
  points: Point2D[];
  domainId: BrainContourDomainId;
  accent: BrainContourAccent;
  weight: "primary" | "capillary";
}

export interface GyriCloudNodeSpec {
  position: [number, number, number];
  accentIndex: 0 | 1 | 2 | 3 | 4;
  domainIndex: 0 | 1 | 2 | 3 | 4;
  scale: number;
  /** 1.0 at central thalamus cleft -> 0.0 at outer cortical rim. */
  coreProximity: number;
  /** 0..1 phase along the folded gyral ridge for traveling pulse shimmer. */
  gyriPhase: number;
}

export const BRAIN_HALF_EXTENT = 5.0;
export const BRAIN_WORLD_SPAN = BRAIN_HALF_EXTENT * 2.0;

/** Open longitudinal medial fissure half-width (`0.16` continuous interhemispheric canyon). */
export const FISSURE_X = 0.16;
/** Subtle fusiform thalamic window parting smoothly from the medial wall (`|sx| <= 0.42, |sy| <= 0.68`). */
export const THALAMIC_CLEFT_CENTER_Y = 0.04;
export const THALAMIC_CLEFT_HALF_X = 0.42;
export const THALAMIC_CLEFT_HALF_Y = 0.68;

const POLE_TOP_Y = 3.94;
const POLE_BOT_Y = -3.56;

const ACCENT_BY_DOMAIN: Record<
  BrainContourDomainId,
  {
    domainIndex: 0 | 1 | 2 | 3 | 4;
    accent: BrainContourAccent;
    accentIndex: 0 | 1 | 2 | 3 | 4;
  }
> = {
  frontal: { domainIndex: 0, accent: "secondary", accentIndex: 1 },
  parietal: { domainIndex: 1, accent: "tertiary", accentIndex: 2 },
  temporal: { domainIndex: 2, accent: "primary", accentIndex: 0 },
  occipital: { domainIndex: 3, accent: "secondary", accentIndex: 1 },
  hub: { domainIndex: 4, accent: "primary", accentIndex: 0 },
};

// ── Deterministic Seeded PRNG ──────────────────────────────────────────────

export function seededRandom(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// ── Scalloped Cerebral Gyri Perimeter (`rightCorticalOuterX(sy)`) ──────────

/**
 * Dorsal lateral silhouette of the right cerebral hemisphere for sy ∈ [POLE_BOT_Y, POLE_TOP_Y].
 * Sculpted as a natural elongated dorsal cerebral ovoid (~0.80 width-to-length ratio) with
 * fuller rounded frontal poles, 12 smooth cortical gyri crowns, and crisp sulcal notches.
 */
export function rightCorticalOuterX(sy: number): number {
  const midY = (POLE_TOP_Y + POLE_BOT_Y) * 0.5; // +0.19
  const halfSpan = (POLE_TOP_Y - POLE_BOT_Y) * 0.5; // 3.75
  const u = Math.max(-1, Math.min(1, (sy - midY) / halfSpan));

  // Rounded polar arch with natural anterior & posterior interhemispheric polar clefts
  const polarArch = Math.pow(Math.max(0, 1 - u * u), 0.41);
  const polarCleft =
    1.0 -
    0.16 * Math.exp(-Math.pow((1 - Math.abs(u)) / 0.072, 2));

  // Natural dorsal cerebral ovoid: fuller rounded frontal convexity + balanced parietal arc
  const macroWidth =
    3.08 *
    (1.0 -
      0.088 * u -
      0.055 * u * u +
      0.075 * Math.exp(-Math.pow((u + 0.1) / 0.36, 2)) +
      0.052 * Math.exp(-Math.pow((u - 0.54) / 0.32, 2)));

  // 12 rounded cortical gyri crowns (`-depth * |sin|^3.2` carves narrow inward sulci
  // between smooth convex gyral bulges)
  const theta = Math.acos(Math.max(-1, Math.min(1, u))); // 0 at frontal pole -> PI at occipital pole
  const gyriScallops =
    -0.105 *
    Math.pow(Math.abs(Math.sin(theta * 12.0 + 0.24)), 3.2) *
    Math.sin(theta);

  // Deeper major anatomical sulcal indentations (Central, Sylvian/Lateral, Pre-occipital)
  const majorSulci =
    -0.125 * Math.exp(-Math.pow((u - 0.33) / 0.065, 2)) - // Central sulcus notch
    0.165 * Math.exp(-Math.pow((u - 0.02) / 0.078, 2)) - // Deep Sylvian lateral cleft
    0.135 * Math.exp(-Math.pow((u + 0.52) / 0.068, 2)) - // Pre-occipital notch
    0.075 * Math.exp(-Math.pow((u - 0.66) / 0.062, 2)); // Superior frontal sulcus

  const rawX = (macroWidth + gyriScallops + majorSulci) * polarCleft;
  return FISSURE_X + Math.max(0, (rawX - FISSURE_X) * polarArch);
}

// ── Anatomical Fusiform Thalamic Cleft & Major Sulci ───────────────────────

/**
 * Smooth fusiform medial fissure contour parting around the recessed Thalamic Core
 * (`|sx| <= 0.42`, `|sy| <= 0.68`) without a sharp mechanical diamond cutout.
 */
export function thalamicCleftX(sy: number): number {
  const dy = Math.abs(sy - THALAMIC_CLEFT_CENTER_Y);
  if (dy >= THALAMIC_CLEFT_HALF_Y) return FISSURE_X;
  const t = dy / THALAMIC_CLEFT_HALF_Y;
  const arch = 0.5 * (1 + Math.cos(t * Math.PI));
  return FISSURE_X + (THALAMIC_CLEFT_HALF_X - FISSURE_X) * arch;
}

/** Backwards-compatible alias for `thalamicCleftX`. */
export const hubClearanceX = thalamicCleftX;

/** Central sulcus separating Frontal lobe from Parietal & Temporal lobes with gyral undulation. */
export function centralSulcusY(sx: number): number {
  const t = Math.max(0, Math.min(1, (sx - 0.36) / 2.54));
  return (
    0.72 +
    0.64 * t +
    0.115 * Math.sin(t * Math.PI * 2.4) +
    0.042 * Math.cos(t * Math.PI * 5.0)
  );
}

/** Parieto-occipital sulcus separating Parietal & Temporal lobes from Occipital lobe. */
export function occipitalSulcusY(sx: number): number {
  const t = Math.max(0, Math.min(1, (sx - FISSURE_X) / 2.65));
  return (
    -1.56 -
    0.42 * t -
    0.095 * Math.sin(t * Math.PI * 2.2) +
    0.035 * Math.sin(t * Math.PI * 4.4)
  );
}

/** Sylvian / superior-temporal sulcus separating medial Parietal lobe from lateral Temporal lobe. */
export function sylvianSulcusX(sy: number): number {
  return 1.66 + 0.14 * sy - 0.072 * sy * sy + 0.05 * Math.sin(sy * 2.8);
}

/**
 * Anatomical domain classifier for continuous bi-hemispheric hover, click routing,
 * and vertex attribute coloring (`"hub" | "frontal" | "parietal" | "temporal" | "occipital"`).
 */
export function classifyCorticalDomain(sx: number, sy: number): BrainContourDomainId {
  const ax = Math.abs(sx);
  const hubNormSq =
    Math.pow(ax / (THALAMIC_CLEFT_HALF_X + 0.14), 2) +
    Math.pow((sy - THALAMIC_CLEFT_CENTER_Y) / (THALAMIC_CLEFT_HALF_Y + 0.14), 2);
  if (hubNormSq <= 1.0) {
    return "hub";
  }
  if (sy < -3.05 || sy < occipitalSulcusY(ax)) {
    return "occipital";
  }
  if (sy > centralSulcusY(ax)) {
    return "frontal";
  }
  if (ax > sylvianSulcusX(sy)) {
    return "temporal";
  }
  return "parietal";
}

// ── Polygon Corner Rounding & Catmull-Rom -> Cubic Bezier Conversion ───────

function dist2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function dedupeClosePoints(pts: Point2D[], minGap = 0.032): Point2D[] {
  const out: Point2D[] = [];
  for (const p of pts) {
    if (out.length === 0 || dist2D(out[out.length - 1], p) >= minGap) {
      out.push(p);
    }
  }
  if (out.length > 2 && dist2D(out[0], out[out.length - 1]) < minGap) {
    out.pop();
  }
  return out;
}

function filletPolygonCorners(pts: Point2D[], radius = 0.08, steps = 3): Point2D[] {
  const clean = dedupeClosePoints(pts, 0.028);
  const n = clean.length;
  if (n < 3) return clean;

  const out: Point2D[] = [];
  for (let i = 0; i < n; i++) {
    const prev = clean[(i - 1 + n) % n];
    const curr = clean[i];
    const next = clean[(i + 1) % n];

    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 1e-4 || len2 < 1e-4) {
      out.push(curr);
      continue;
    }

    const u1x = v1x / len1;
    const u1y = v1y / len1;
    const u2x = v2x / len2;
    const u2y = v2y / len2;
    const dot = Math.max(-1, Math.min(1, u1x * u2x + u1y * u2y));
    const turnAngle = Math.PI - Math.acos(dot);

    if (turnAngle < 0.38) {
      out.push(curr);
      continue;
    }

    const cut = Math.min(radius, len1 * 0.35, len2 * 0.35);
    const pStart: Point2D = [curr[0] + u1x * cut, curr[1] + u1y * cut];
    const pEnd: Point2D = [curr[0] + u2x * cut, curr[1] + u2y * cut];

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const omt = 1 - t;
      out.push([
        omt * omt * pStart[0] + 2 * omt * t * curr[0] + t * t * pEnd[0],
        omt * omt * pStart[1] + 2 * omt * t * curr[1] + t * t * pEnd[1],
      ]);
    }
  }
  return dedupeClosePoints(out, 0.022);
}

function signedArea(pts: Point2D[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area * 0.5;
}

function ensureCCW(pts: Point2D[]): Point2D[] {
  return signedArea(pts) < 0 ? [...pts].reverse() : pts;
}

function polygonCentroid(pts: Point2D[]): Point2D {
  let cx = 0;
  let cy = 0;
  let aSum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const cross = a[0] * b[1] - b[0] * a[1];
    cx += (a[0] + b[0]) * cross;
    cy += (a[1] + b[1]) * cross;
    aSum += cross;
  }
  if (Math.abs(aSum) < 1e-6) return [0, 0];
  return [cx / (3 * aSum), cy / (3 * aSum)];
}

function buildClosedBezierContour(rawPoints: Point2D[], tension = 0.2): ClosedBezierContour {
  const pts = ensureCCW(rawPoints);
  const n = pts.length;
  const segments: CubicBezierSegment[] = [];

  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];

    const segLen = dist2D(p1, p2);
    const prevLen = Math.max(1e-4, dist2D(p0, p2));
    const nextLen = Math.max(1e-4, dist2D(p1, p3));

    const t1Scale = tension * Math.min(1, (segLen * 2) / prevLen);
    const t2Scale = tension * Math.min(1, (segLen * 2) / nextLen);

    const cp1: Point2D = [
      p1[0] + (p2[0] - p0[0]) * t1Scale,
      p1[1] + (p2[1] - p0[1]) * t1Scale,
    ];
    const cp2: Point2D = [
      p2[0] - (p3[0] - p1[0]) * t2Scale,
      p2[1] - (p3[1] - p1[1]) * t2Scale,
    ];
    segments.push({ cp1, cp2, to: p2 });
  }

  const dense: Point2D[] = [];
  let cursor = pts[0];
  for (const seg of segments) {
    const subSteps = 3;
    for (let s = 0; s < subSteps; s++) {
      const t = s / subSteps;
      const omt = 1 - t;
      dense.push([
        omt * omt * omt * cursor[0] +
          3 * omt * omt * t * seg.cp1[0] +
          3 * omt * t * t * seg.cp2[0] +
          t * t * t * seg.to[0],
        omt * omt * omt * cursor[1] +
          3 * omt * omt * t * seg.cp1[1] +
          3 * omt * t * t * seg.cp2[1] +
          t * t * t * seg.to[1],
      ]);
    }
    cursor = seg.to;
  }

  return { start: pts[0], segments, points: dense };
}

function mirrorContourX(contour: ClosedBezierContour): ClosedBezierContour {
  const mirroredRaw = contour.points.map(([x, y]): Point2D => [-x, y]).reverse();
  const n = contour.segments.length;
  const start: Point2D = [-contour.start[0], contour.start[1]];
  const segments: CubicBezierSegment[] = [];

  const origStarts: Point2D[] = [contour.start];
  for (let i = 0; i < n - 1; i++) {
    origStarts.push(contour.segments[i].to);
  }

  for (let i = n - 1; i >= 0; i--) {
    const seg = contour.segments[i];
    const prevPt = origStarts[i];
    segments.push({
      cp1: [-seg.cp2[0], seg.cp2[1]],
      cp2: [-seg.cp1[0], seg.cp1[1]],
      to: [-prevPt[0], prevPt[1]],
    });
  }

  return { start, segments, points: mirroredRaw };
}

// ── Build Unified Bi-Hemispheric Crystal Cortex + Tucked Bilateral Cerebellum ─

function buildRightHemisphereRaw(): Point2D[] {
  const pts: Point2D[] = [];

  // Posterior occipital medial polar cleft (archs above tucked cerebellum)
  pts.push([FISSURE_X, POLE_BOT_Y + 0.22]);
  pts.push([FISSURE_X + 0.20, POLE_BOT_Y + 0.03]);

  // Continuous scalloped outer right cerebral hemisphere (occipital -> temporal -> frontal)
  const outerSteps = 72;
  const yStart = POLE_BOT_Y + 0.03;
  const yEnd = POLE_TOP_Y - 0.06;
  for (let i = 1; i <= outerSteps; i++) {
    const sy = yStart + ((yEnd - yStart) * i) / outerSteps;
    pts.push([rightCorticalOuterX(sy), sy]);
  }

  // Anterior polar medial shoulder into longitudinal fissure
  pts.push([FISSURE_X + 0.16, POLE_TOP_Y - 0.12]);
  pts.push([FISSURE_X, POLE_TOP_Y - 0.30]);

  // Continuous medial fissure wall curving smoothly around fusiform thalamic cleft
  const medialSteps = 34;
  const mTop = POLE_TOP_Y - 0.30;
  const mBot = POLE_BOT_Y + 0.22;
  for (let i = 1; i < medialSteps; i++) {
    const sy = mTop - ((mTop - mBot) * i) / medialSteps;
    pts.push([thalamicCleftX(sy), sy]);
  }

  return filletPolygonCorners(pts, 0.075, 2);
}

/**
 * Tucked bilateral striated cerebellum nestled beneath the posterior occipital overhang
 * (`sy ∈ [-2.78, -3.70]`, `|sx| <= 1.32`), tapering smoothly toward the spinal uplink.
 */
function buildTuckedCerebellumRaw(): Point2D[] {
  const rightHalf: Point2D[] = [
    [0.0, -2.86], // Superior vermis tucked cleanly beneath occipital cleft
    [0.36, -2.78], // Anterior cerebellar lobe tucked under occipital tentorium
    [0.82, -2.84],
    [1.18, -2.98],
    [1.32, -3.20], // Rounded lateral cerebellar hemisphere
    [1.26, -3.42],
    [0.98, -3.58],
    [0.56, -3.65],
    [0.22, -3.70], // Inferior cerebellar peduncle tapering toward spinal uplink
    [0.0, -3.67], // Inferior vermis notch
  ];

  const full: Point2D[] = [];
  for (let i = rightHalf.length - 1; i >= 0; i--) {
    full.push(rightHalf[i]);
  }
  for (let i = 1; i < rightHalf.length - 1; i++) {
    full.push([-rightHalf[i][0], rightHalf[i][1]]);
  }

  return filletPolygonCorners(full, 0.07, 2);
}

// ── Split Left & Right Hemisphere Interposer Contours (|sx| >= 0.19) ───────

function buildRightSplitInterposerRaw(scale: number, outerPad: number, medialMinX: number): Point2D[] {
  const pts: Point2D[] = [];
  const yBot = (POLE_BOT_Y + 0.08) * scale;
  const yTop = (POLE_TOP_Y - 0.1) * scale;

  pts.push([medialMinX, yBot + 0.14]);
  pts.push([medialMinX + 0.16, yBot]);

  const outerSteps = 44;
  for (let i = 1; i < outerSteps; i++) {
    const t = i / outerSteps;
    const syUnscaled = POLE_BOT_Y + 0.08 + (POLE_TOP_Y - 0.18 - POLE_BOT_Y) * t;
    const sx = Math.max(medialMinX + 0.15, (rightCorticalOuterX(syUnscaled) + outerPad) * scale);
    pts.push([sx, syUnscaled * scale]);
  }

  pts.push([medialMinX + 0.16, yTop]);
  pts.push([medialMinX, yTop - 0.16]);

  // Down the medial fissure wall skirting cleanly around the fusiform thalamic window
  const downSteps = 26;
  for (let i = 1; i < downSteps; i++) {
    const sy = yTop - 0.16 - ((yTop - 0.16 - (yBot + 0.14)) * i) / downSteps;
    const cleftMoat = thalamicCleftX(sy / scale) + 0.025;
    pts.push([Math.max(medialMinX, cleftMoat), sy]);
  }

  return filletPolygonCorners(pts, 0.085, 2);
}

// ── Point-in-Polygon & Boundary Clearance ──────────────────────────────────

export function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  const [px, py] = pt;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return dist2D(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

export function polygonEdgeDistance(pt: Point2D, poly: Point2D[]): number {
  let minD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const d = distToSegment(pt, poly[i], poly[(i + 1) % poly.length]);
    if (d < minD) minD = d;
  }
  return minD;
}

// ── Instantiate Exported 3 Sculpted Contours & 4 Split Interposers ─────────

const rightHemiContour = buildClosedBezierContour(buildRightHemisphereRaw(), 0.18);
const leftHemiContour = mirrorContourX(rightHemiContour);
const rightHemiCentroid = polygonCentroid(rightHemiContour.points);

const leftCortexChiplet: ChipletContourSpec = {
  id: "left-cortex",
  domainId: "frontal",
  domainIndex: ACCENT_BY_DOMAIN.frontal.domainIndex,
  accent: ACCENT_BY_DOMAIN.frontal.accent,
  accentIndex: ACCENT_BY_DOMAIN.frontal.accentIndex,
  hemisphere: "left",
  centroid: [-rightHemiCentroid[0], rightHemiCentroid[1]],
  contour: leftHemiContour,
};

const rightCortexChiplet: ChipletContourSpec = {
  id: "right-cortex",
  domainId: "parietal",
  domainIndex: ACCENT_BY_DOMAIN.parietal.domainIndex,
  accent: ACCENT_BY_DOMAIN.parietal.accent,
  accentIndex: ACCENT_BY_DOMAIN.parietal.accentIndex,
  hemisphere: "right",
  centroid: rightHemiCentroid,
  contour: rightHemiContour,
};

const cerebellumContour = buildClosedBezierContour(buildTuckedCerebellumRaw(), 0.18);
const cerebellumChiplet: ChipletContourSpec = {
  id: "cerebellum",
  domainId: "occipital",
  domainIndex: ACCENT_BY_DOMAIN.occipital.domainIndex,
  accent: "primary",
  accentIndex: 0,
  hemisphere: "center",
  centroid: polygonCentroid(cerebellumContour.points),
  contour: cerebellumContour,
};

export const CHIPLET_CONTOURS: readonly ChipletContourSpec[] = [
  leftCortexChiplet,
  rightCortexChiplet,
  cerebellumChiplet,
];

const interARightContour = buildClosedBezierContour(
  buildRightSplitInterposerRaw(1.0, 0.04, 0.175),
  0.2
);
const interALeftContour = mirrorContourX(interARightContour);

const interBRightContour = buildClosedBezierContour(
  buildRightSplitInterposerRaw(0.94, 0.0, 0.2),
  0.2
);
const interBLeftContour = mirrorContourX(interBRightContour);

export const INTERPOSER_CONTOURS: readonly InterposerContourSpec[] = [
  {
    id: "interposerA-left",
    tier: "A",
    hemisphere: "left",
    planeMultiplier: 0.95,
    baseElevation: 0.34,
    thickness: 0.026,
    contour: interALeftContour,
  },
  {
    id: "interposerA-right",
    tier: "A",
    hemisphere: "right",
    planeMultiplier: 0.95,
    baseElevation: 0.34,
    thickness: 0.026,
    contour: interARightContour,
  },
  {
    id: "interposerB-left",
    tier: "B",
    hemisphere: "left",
    planeMultiplier: 1.2,
    baseElevation: 0.68,
    thickness: 0.022,
    contour: interBLeftContour,
  },
  {
    id: "interposerB-right",
    tier: "B",
    hemisphere: "right",
    planeMultiplier: 1.2,
    baseElevation: 0.68,
    thickness: 0.022,
    contour: interBRightContour,
  },
];

// ── 45° Radial PCB Arteries & Pinpoint TSV Sparks ──────────────────────────

function findOwningChiplet(
  sx: number,
  sy: number,
  minEdgeClearance = 0.085,
  preferCerebellum = false
): ChipletContourSpec | null {
  const ordered = preferCerebellum
    ? [cerebellumChiplet, leftCortexChiplet, rightCortexChiplet]
    : [leftCortexChiplet, rightCortexChiplet, cerebellumChiplet];
  for (const c of ordered) {
    if (
      pointInPolygon([sx, sy], c.contour.points) &&
      polygonEdgeDistance([sx, sy], c.contour.points) >= minEdgeClearance
    ) {
      return c;
    }
  }
  return null;
}

function generateArteriesAndPinpointSparks(): {
  pads: TsvPadSpec[];
  arteries: ArteryPathSpec[];
} {
  const pads: TsvPadSpec[] = [];
  const arteries: ArteryPathSpec[] = [];
  let nextId = 0;

  const tryAddSpark = (
    sx: number,
    sy: number,
    isCoreVertex: boolean,
    minDist = 0.22,
    preferCerebellum = false
  ): TsvPadSpec | null => {
    const owner = findOwningChiplet(sx, sy, 0.08, preferCerebellum);
    if (!owner) return null;
    for (const existing of pads) {
      if (Math.hypot(existing.sx - sx, existing.sy - sy) < minDist) return null;
    }
    const domainId = preferCerebellum ? "occipital" : classifyCorticalDomain(sx, sy);
    const meta = ACCENT_BY_DOMAIN[domainId];
    const spec: TsvPadSpec = {
      id: nextId++,
      sx: Number(sx.toFixed(4)),
      sy: Number(sy.toFixed(4)),
      x: Number(sx.toFixed(4)),
      z: Number((-sy).toFixed(4)),
      chipletId: owner.id,
      domainId,
      domainIndex: meta.domainIndex,
      accent: meta.accent,
      accentIndex: meta.accentIndex,
      isCoreVertex,
    };
    pads.push(spec);
    return spec;
  };

  // 1. Medial Fissure & Fusiform Thalamic Shoulder Vertices
  for (const sy of [0.88, 1.48, 2.12, 2.74, 3.30, -0.82, -1.46, -2.14, -2.80]) {
    tryAddSpark(0.32, sy, Math.abs(sy) < 1.0, 0.22);
    tryAddSpark(-0.32, sy, Math.abs(sy) < 1.0, 0.22);
  }

  // 2. 45° Octilinear Radial PCB Artery Trees fanning from Thalamic Cleft into Cortical Gyri
  const rightArterySeeds: Array<{
    start: Point2D;
    waypoints: Point2D[];
    weight: "primary" | "capillary";
  }> = [
    // Anterior Frontal arteries
    { start: [0.28, 0.92], waypoints: [[0.28, 1.68], [0.54, 1.94], [0.54, 2.48], [0.76, 2.70], [0.76, 3.32]], weight: "primary" },
    { start: [0.42, 0.78], waypoints: [[0.92, 1.44], [0.92, 2.08], [1.22, 2.38], [1.22, 2.94], [1.46, 3.18]], weight: "primary" },
    { start: [0.50, 0.64], waypoints: [[1.24, 1.42], [1.68, 1.42], [2.04, 1.78], [2.04, 2.30]], weight: "primary" },
    { start: [0.92, 1.44], waypoints: [[1.40, 1.92], [1.72, 1.92], [1.92, 2.50]], weight: "capillary" },
    { start: [1.24, 1.42], waypoints: [[1.62, 1.80], [2.14, 1.80], [2.38, 2.04]], weight: "capillary" },
    { start: [0.54, 2.48], waypoints: [[0.34, 2.68], [0.34, 3.38]], weight: "capillary" },

    // Lateral Parietal -> Temporal arteries
    { start: [0.56, 0.36], waypoints: [[1.22, 0.80], [1.66, 0.80], [2.02, 1.18], [2.46, 1.18]], weight: "primary" },
    { start: [0.56, 0.14], waypoints: [[1.38, 0.14], [1.66, 0.40], [2.08, 0.40], [2.42, 0.74], [2.72, 0.74]], weight: "primary" },
    { start: [0.56, -0.06], waypoints: [[1.42, -0.06], [1.68, -0.30], [2.12, -0.30], [2.48, -0.66], [2.78, -0.36]], weight: "primary" },
    { start: [0.52, -0.32], waypoints: [[1.28, -0.78], [1.64, -0.78], [2.02, -1.14], [2.42, -1.14]], weight: "primary" },
    { start: [1.38, 0.14], waypoints: [[1.94, 0.14], [2.32, 0.14], [2.70, 0.14]], weight: "capillary" },
    { start: [1.28, -0.78], waypoints: [[1.28, -1.24], [1.58, -1.52]], weight: "capillary" },
    { start: [2.02, -1.14], waypoints: [[2.28, -0.88], [2.62, -0.88]], weight: "capillary" },

    // Posterior Parietal -> Occipital arteries
    { start: [0.46, -0.58], waypoints: [[1.04, -1.10], [1.04, -1.66], [1.42, -2.04], [1.76, -2.36]], weight: "primary" },
    { start: [0.34, -0.74], waypoints: [[0.76, -1.22], [0.76, -1.88], [1.08, -2.20], [1.08, -2.76], [1.32, -3.00]], weight: "primary" },
    { start: [0.26, -0.94], waypoints: [[0.26, -1.74], [0.52, -1.98], [0.52, -2.60], [0.70, -2.78], [0.70, -3.14]], weight: "primary" },
    { start: [1.42, -2.04], waypoints: [[1.84, -2.04], [2.14, -2.32]], weight: "capillary" },
    { start: [0.76, -1.88], waypoints: [[0.76, -2.48], [0.42, -2.82]], weight: "capillary" },
  ];

  for (const seed of rightArterySeeds) {
    const rightChain: Point2D[] = [seed.start, ...seed.waypoints];
    const leftChain: Point2D[] = rightChain.map(([x, y]) => [-x, y]);
    const tip = seed.waypoints[seed.waypoints.length - 1];
    const domainId = classifyCorticalDomain(tip[0], tip[1]);
    const meta = ACCENT_BY_DOMAIN[domainId];

    arteries.push({
      points: rightChain,
      domainId,
      accent: meta.accent,
      weight: seed.weight,
    });
    arteries.push({
      points: leftChain,
      domainId,
      accent: meta.accent,
      weight: seed.weight,
    });

    for (let i = 0; i < rightChain.length; i++) {
      const [rx, ry] = rightChain[i];
      tryAddSpark(rx, ry, i === 0, 0.14);
      tryAddSpark(-rx, ry, i === 0, 0.14);
    }
  }

  // 3. Tucked Cerebellar Folia & Vermis Peduncle Arteries (`sy ∈ [-2.88, -3.64]`)
  const cerebellarArteries: Point2D[][] = [
    [[0.0, -2.92], [0.0, -3.64]],
    [[0.20, -2.96], [0.68, -3.02], [1.12, -3.14]],
    [[-0.20, -2.96], [-0.68, -3.02], [-1.12, -3.14]],
    [[0.20, -3.22], [0.64, -3.28], [1.04, -3.38]],
    [[-0.20, -3.22], [-0.64, -3.28], [-1.04, -3.38]],
    [[0.18, -3.44], [0.54, -3.50], [0.80, -3.54]],
    [[-0.18, -3.44], [-0.54, -3.50], [-0.80, -3.54]],
  ];
  for (const chain of cerebellarArteries) {
    arteries.push({
      points: chain,
      domainId: "occipital",
      accent: "primary",
      weight: "primary",
    });
    for (const [bx, by] of chain) {
      tryAddSpark(bx, by, false, 0.20, true);
    }
  }

  return { pads, arteries };
}

const ARTERY_NETWORK = generateArteriesAndPinpointSparks();
export const TSV_PADS: readonly TsvPadSpec[] = ARTERY_NETWORK.pads;
export const ARTERY_PATHS: readonly ArteryPathSpec[] = ARTERY_NETWORK.arteries;

// ── Sculpted 3D Sulcal Relief, Gyral Heightfield & Tucked Cerebellum ───────

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Normalized sulcal valley depth `[0..1]` (`0` = broad gyral crown peak, `1` = deep carved
 * sulcal valley floor) combining Central, Parieto-occipital, Sylvian, and curved cortical folds.
 */
export function evalSulcusDepth(sx: number, sy: number): number {
  const ax = Math.abs(sx);

  // Major anatomical inter-lobar sulci
  const dCentral = Math.abs(sy - centralSulcusY(ax));
  const dOccipital = Math.abs(sy - occipitalSulcusY(ax));
  const dSylvian = Math.abs(ax - sylvianSulcusX(sy));

  const centralSulcus = Math.exp(-Math.pow(dCentral / 0.165, 2));
  const occipitalSulcus = Math.exp(-Math.pow(dOccipital / 0.175, 2));
  const sylvianMask = smoothstep01(-1.7, -1.1, sy) * (1 - smoothstep01(0.85, 1.35, sy));
  const sylvianSulcus = Math.exp(-Math.pow(dSylvian / 0.18, 2)) * sylvianMask;

  // Secondary undulating cortical gyri/sulci folds (smoothly symmetric across hemispheres)
  const warpX = ax * 2.35 + 0.42 * Math.sin(sy * 1.45);
  const warpY = sy * 1.95 + 0.36 * Math.cos(ax * 1.65);
  const foldA = Math.pow(Math.max(0, 1 - Math.abs(Math.sin(warpX + warpY * 0.65))), 3.4);
  const foldB = Math.pow(Math.max(0, 1 - Math.abs(Math.cos(warpX * 0.72 - warpY * 1.15))), 3.8);
  const secondarySulcus = Math.min(1, foldA * 0.58 + foldB * 0.46);

  // Combine major fissures + secondary cortical folds, damped right along medial fissure rim
  const medialFade = smoothstep01(FISSURE_X + 0.04, FISSURE_X + 0.38, ax);
  const majorDepth = Math.max(centralSulcus, occipitalSulcus, sylvianSulcus);
  const combined = Math.min(1, Math.max(majorDepth * 0.96, secondarySulcus * 0.78 * medialFade));
  return combined;
}

/**
 * Tucked bilateral 3D cerebellar dome height (`sy ∈ [-2.78, -3.70]`, `|sx| <= 1.32`),
 * resting physically beneath the overhanging occipital tentorium (`y ≈ 0.08–0.22`).
 */
export function evalCerebellumDomeHeight(sx: number, sy: number): number {
  const bw = Math.abs(sx) / 1.34;
  const fy = (sy + 3.24) / 0.48;
  const rad = Math.min(1, bw * bw + fy * fy);
  const mound = Math.pow(Math.max(0, 1 - rad), 0.58);
  const vermisDip = 1.0 - 0.32 * Math.exp(-Math.pow(sx / 0.22, 2));
  const foliaFold = 0.022 * Math.sin((sy + 2.84) * 20.0);
  const peduncleTaper =
    sy < -3.54 ? Math.max(0.05, 0.11 * Math.exp(-Math.pow(sx / 0.26, 2))) : 0;
  return Math.max(0.06, 0.22 * mound * vermisDip + foliaFold * mound + peduncleTaper);
}

/**
 * Full-volume 3D cerebral cranial vault + sculptural sulcal/gyral relief (`0.18–0.24`
 * deep carved sulci, `+0.11–0.16` domed gyri, and `y ≈ 0.52–0.58` posterior occipital
 * overhang arching above the tucked cerebellum).
 */
export function cloudCanopyDomeHeight(sx: number, sy: number): number {
  if (sy < -3.56) {
    return evalCerebellumDomeHeight(sx, sy);
  }

  const ax = Math.abs(sx);
  const nx = sx / 3.12;
  const ny = (sy - 0.32) / 3.92;
  const r2 = Math.min(1, nx * nx + ny * ny);
  const macroDome = Math.pow(Math.max(0, 1 - r2), 0.48);

  // Plump bilateral hemisphere crowns + posterior occipital overhang above cerebellum
  const bilateralCrown =
    0.24 * Math.exp(-Math.pow((ax - 1.18) / 1.25, 2) - Math.pow((sy - 0.45) / 2.80, 2));
  const temporalBulge =
    0.13 * Math.exp(-Math.pow((ax - 2.25) / 0.85, 2) - Math.pow((sy + 0.1) / 1.55, 2));
  const occipitalOverhang =
    0.26 * Math.exp(-Math.pow((sy + 3.15) / 0.72, 2)) * Math.exp(-Math.pow(ax / 2.1, 2));

  // Smooth rounded interhemispheric longitudinal canyon along sx -> 0 (no sheer vertical walls)
  const canyonDip = 0.18 + 0.82 * (1 - Math.exp(-Math.pow(Math.max(0, ax - 0.12) / 0.48, 2)));

  // Sculpted 3D sulcal valleys (-0.21) & domed gyral crowns (+0.14)
  const edgeDamp = Math.min(1, macroDome * 1.45);
  const sulcus = evalSulcusDepth(sx, sy);
  const gyralSculpt = (0.14 * (1 - sulcus) - 0.21 * sulcus) * edgeDamp;

  const baseHeight =
    (1.04 * macroDome + bilateralCrown + temporalBulge + occipitalOverhang) * canyonDip;
  const hemisphereHeight = Math.max(0.08, baseHeight + gyralSculpt);

  // Softly sloping shoulder around the narrow fusiform thalamic cleft (`|sx| <= 0.42, |sy| <= 0.68`)
  const cleftDist = Math.hypot(
    ax / (THALAMIC_CLEFT_HALF_X + 0.18),
    (sy - THALAMIC_CLEFT_CENTER_Y) / (THALAMIC_CLEFT_HALF_Y + 0.18)
  );
  const cleftSoft = 1 - smoothstep01(0.65, 1.35, cleftDist);
  const medialShoulder = 0.22 - 0.04 * cleftSoft;

  return Math.max(0.08, hemisphereHeight * (1 - cleftSoft * 0.45) + medialShoulder * (cleftSoft * 0.45));
}

function classifyDomainAt(sx: number, sy: number): {
  domainIndex: 0 | 1 | 2 | 3 | 4;
  accentIndex: 0 | 1 | 2 | 3 | 4;
} {
  const domain = classifyCorticalDomain(sx, sy);
  const meta = ACCENT_BY_DOMAIN[domain];
  return { domainIndex: meta.domainIndex, accentIndex: meta.accentIndex };
}

function buildVolumetricGyriCloud(): {
  nodes: GyriCloudNodeSpec[];
  filamentIndices: number[];
} {
  const nodes: GyriCloudNodeSpec[] = [];
  const filamentIndices: number[] = [];

  const pushNode = (
    sx: number,
    sy: number,
    yLift: number,
    gyriPhase: number,
    scaleMult = 1.0,
    isCerebellum = false
  ): number => {
    const { domainIndex, accentIndex } = isCerebellum
      ? { domainIndex: 3 as const, accentIndex: 0 as const }
      : classifyDomainAt(sx, sy);
    const distFromCore = Math.hypot(sx / 3.05, (sy - THALAMIC_CLEFT_CENTER_Y) / 3.75);
    const coreProximity = Math.max(0, Math.min(1, 1 - Math.pow(distFromCore, 0.82)));
    const baseY = isCerebellum ? evalCerebellumDomeHeight(sx, sy) : cloudCanopyDomeHeight(sx, sy);
    const wy = baseY + yLift;
    nodes.push({
      position: [Number(sx.toFixed(4)), Number(wy.toFixed(4)), Number((-sy).toFixed(4))],
      accentIndex,
      domainIndex,
      scale: Number((scaleMult * (0.78 + coreProximity * 0.45)).toFixed(3)),
      coreProximity: Number(coreProximity.toFixed(3)),
      gyriPhase: Number((gyriPhase % 1).toFixed(3)),
    });
    return nodes.length - 1;
  };

  // 1. 28 Bilaterally Paired Folded Cortical Gyri Ribbons
  const ribbonCount = 14;
  const samplesPerRibbon = 54;

  for (let r = 0; r < ribbonCount; r++) {
    const frac = (r + 0.5) / ribbonCount;
    const foldFreq = 4.0 + (r % 4) * 1.5;
    const foldAmp = 0.08 * (1 - frac * 0.35);

    for (const sign of [1, -1] as const) {
      let prevIdx = -1;
      for (let s = 0; s < samplesPerRibbon; s++) {
        const t = (s + 0.5) / samplesPerRibbon;
        const syBase = POLE_BOT_Y + 0.16 + (POLE_TOP_Y - 0.32 - POLE_BOT_Y) * t;
        const outerX = rightCorticalOuterX(syBase) - 0.08;
        const innerX = Math.max(0.185, thalamicCleftX(syBase) + 0.04);
        if (outerX <= innerX + 0.05) {
          prevIdx = -1;
          continue;
        }

        const wave = Math.sin(t * Math.PI * foldFreq + r * 1.15) * foldAmp;
        const rawAbsX = innerX + (outerX - innerX) * frac + wave;
        const clampedAbsX = Math.max(innerX, Math.min(outerX, rawAbsX));
        const sx = sign * clampedAbsX;
        const sy = syBase + Math.cos(t * Math.PI * (foldFreq + 2) + r) * 0.045;

        const yLift =
          0.03 +
          0.12 * Math.pow(Math.sin(t * Math.PI * foldFreq + r * 0.7) * 0.5 + 0.5, 1.5) +
          seededRandom(r * 131.7 + s * 19.3) * 0.04;

        const idx = pushNode(sx, sy, yLift, (t + r * 0.13) % 1, frac > 0.85 ? 1.1 : 0.92);
        if (prevIdx !== -1) {
          filamentIndices.push(prevIdx, idx);
        }
        prevIdx = idx;
      }
    }
  }

  // 2. Recessed Fusiform Thalamic Core Volumetric Halo (~72 nodes inside cleft)
  const coreRings = 3;
  for (let ring = 1; ring <= coreRings; ring++) {
    const rf = ring / coreRings;
    const count = 16 + ring * 6;
    let firstIdx = -1;
    let prevIdx = -1;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const sx = Math.cos(a) * (THALAMIC_CLEFT_HALF_X * 0.82) * rf;
      const sy = THALAMIC_CLEFT_CENTER_Y + Math.sin(a) * (THALAMIC_CLEFT_HALF_Y * 0.82) * rf;
      const yLift = 0.04 + (1 - rf) * 0.14;
      const idx = pushNode(sx, sy, yLift, (k / count + ring * 0.17) % 1, 1.18 - rf * 0.15);
      if (firstIdx === -1) firstIdx = idx;
      if (prevIdx !== -1) filamentIndices.push(prevIdx, idx);
      prevIdx = idx;
    }
    if (prevIdx !== -1 && firstIdx !== -1) {
      filamentIndices.push(prevIdx, firstIdx);
    }
  }

  // 3. Tucked Cerebellar Folia Synaptic Arcs (`sy ∈ [-3.16, -3.94]`)
  for (let folia = 0; folia < 5; folia++) {
    const syBase = -3.22 - folia * 0.155;
    const span = 1.38 - folia * 0.14;
    for (const sign of [1, -1] as const) {
      let prevIdx = -1;
      const steps = 9;
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const sx = sign * (0.14 + t * (span - 0.14));
        const sy = syBase - Math.sin(t * Math.PI) * 0.065;
        const idx = pushNode(
          sx,
          sy,
          0.02 + (1 - t) * 0.05,
          (t + folia * 0.2) % 1,
          0.88,
          true
        );
        if (prevIdx !== -1) filamentIndices.push(prevIdx, idx);
        prevIdx = idx;
      }
    }
  }

  return { nodes, filamentIndices };
}

const VOLUMETRIC_GYRI_CLOUD = buildVolumetricGyriCloud();
export const GYRI_CLOUD_NODES: readonly GyriCloudNodeSpec[] = VOLUMETRIC_GYRI_CLOUD.nodes;
export const GYRI_FILAMENT_INDICES: readonly number[] = VOLUMETRIC_GYRI_CLOUD.filamentIndices;

export const CLOUD_NODES = GYRI_CLOUD_NODES;
export const CLOUD_EDGE_INDICES = GYRI_FILAMENT_INDICES;

// ── SVG Coordinate & Path Serialization Helpers ────────────────────────────

export function planarToPixel(sx: number, sy: number, size = 1024): Point2D {
  const px = ((sx + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN) * size;
  const py = ((BRAIN_HALF_EXTENT - sy) / BRAIN_WORLD_SPAN) * size;
  return [px, py];
}

export function contourToSvgPath(contour: ClosedBezierContour, size = 1024): string {
  const [sx0, sy0] = planarToPixel(contour.start[0], contour.start[1], size);
  const parts: string[] = [`M ${sx0.toFixed(2)} ${sy0.toFixed(2)}`];
  for (const seg of contour.segments) {
    const [c1x, c1y] = planarToPixel(seg.cp1[0], seg.cp1[1], size);
    const [c2x, c2y] = planarToPixel(seg.cp2[0], seg.cp2[1], size);
    const [tx, ty] = planarToPixel(seg.to[0], seg.to[1], size);
    parts.push(
      `C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${tx.toFixed(2)} ${ty.toFixed(2)}`
    );
  }
  parts.push("Z");
  return parts.join(" ");
}
