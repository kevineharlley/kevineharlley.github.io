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
export const BRAIN_MACRO_SCALE = 2.6;

export const HERO_BASE_YAW = 1.92;
export const HERO_FOV_DEG = 42;
export const HERO_REF_DIST = 15.6 * BRAIN_MACRO_SCALE;
export const CORE_SADDLE_Y = 0.36;

export interface HeroStageLayout {
  dxPx: number;
  dyPx: number;
  distScale: number;
  sizePx: number;
  leftPx: number;
  topPx: number;
}

/** Open longitudinal medial fissure half-width (`0.095` cohesive interhemispheric canyon). */
export const FISSURE_X = 0.095;
/** Subtle fusiform thalamic window parting smoothly from the medial wall (`|sx| <= 0.28, |sy| <= 0.48`). */
export const THALAMIC_CLEFT_CENTER_Y = 0.04;
export const THALAMIC_CLEFT_HALF_X = 0.28;
export const THALAMIC_CLEFT_HALF_Y = 0.48;

const POLE_TOP_Y = 3.92;
const POLE_BOT_Y = -3.48;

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
  const midY = (POLE_TOP_Y + POLE_BOT_Y) * 0.5;
  const halfSpan = (POLE_TOP_Y - POLE_BOT_Y) * 0.5;
  const u = Math.max(-1, Math.min(1, (sy - midY) / halfSpan));

  // Smooth C² polar arch without sharp corner steps or deep notch cutouts
  const polarArch = Math.pow(Math.max(0, 1 - u * u), 0.46);
  const polarCleft =
    1.0 -
    0.08 * Math.exp(-Math.pow((1 - Math.abs(u)) / 0.085, 2));

  // Cohesive ovoid dorsal cerebral profile with balanced frontal/temporal fullness
  const macroWidth =
    3.02 *
    (1.0 -
      0.105 * u -
      0.045 * u * u +
      0.095 * Math.exp(-Math.pow((u + 0.16) / 0.42, 2)));

  // Soft undulating cortical gyri perimeter (broad crowns, subtle sulcal indents)
  const theta = Math.acos(Math.max(-1, Math.min(1, u)));
  const gyriScallops =
    -0.022 *
    Math.pow(Math.abs(Math.sin(theta * 10.0 + 0.3)), 2.4) *
    Math.sin(theta);

  // Subtle macro-contour indentations along Sylvian & pre-occipital transitions
  const majorSulci =
    -0.042 * Math.exp(-Math.pow((u - 0.06) / 0.18, 2)) -
    0.028 * Math.exp(-Math.pow((u + 0.50) / 0.16, 2));

  const rawWidth = (macroWidth + gyriScallops + majorSulci) * polarCleft;
  return FISSURE_X + Math.max(0, rawWidth - FISSURE_X) * polarArch;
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

  // Posterior occipital medial polar cleft (arches above tucked cerebellum)
  pts.push([FISSURE_X, POLE_BOT_Y + 0.18]);
  pts.push([FISSURE_X + 0.16, POLE_BOT_Y + 0.03]);

  // Continuous outer right cerebral hemisphere (occipital -> temporal -> frontal)
  const outerSteps = 72;
  const yStart = POLE_BOT_Y + 0.03;
  const yEnd = POLE_TOP_Y - 0.06;
  for (let i = 1; i <= outerSteps; i++) {
    const sy = yStart + ((yEnd - yStart) * i) / outerSteps;
    pts.push([rightCorticalOuterX(sy), sy]);
  }

  // Anterior polar medial shoulder into longitudinal fissure
  pts.push([FISSURE_X + 0.14, POLE_TOP_Y - 0.10]);
  pts.push([FISSURE_X, POLE_TOP_Y - 0.24]);

  // Continuous medial fissure wall curving smoothly around fusiform thalamic cleft
  const medialSteps = 34;
  const mTop = POLE_TOP_Y - 0.24;
  const mBot = POLE_BOT_Y + 0.18;
  for (let i = 1; i < medialSteps; i++) {
    const sy = mTop - ((mTop - mBot) * i) / medialSteps;
    pts.push([thalamicCleftX(sy), sy]);
  }

  return filletPolygonCorners(pts, 0.075, 2);
}

/**
 * Compact bilateral striated cerebellum tucked beneath the posterior occipital overhang
 * (`sy ∈ [-2.32, -3.38]`, `|sx| <= 1.36`), nested cleanly inside `POLE_BOT_Y`.
 */
function buildTuckedCerebellumRaw(): Point2D[] {
  const rightHalf: Point2D[] = [
    [0.0, -2.38],
    [0.38, -2.32],
    [0.86, -2.42],
    [1.24, -2.62],
    [1.36, -2.88],
    [1.24, -3.14],
    [0.92, -3.30],
    [0.48, -3.38],
    [0.16, -3.35],
    [0.0, -3.28],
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
  buildRightSplitInterposerRaw(1.0, 0.04, 0.115),
  0.2
);
const interALeftContour = mirrorContourX(interARightContour);

const interBRightContour = buildClosedBezierContour(
  buildRightSplitInterposerRaw(0.94, 0.0, 0.14),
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

  // 3. Tucked Cerebellar Folia & Vermis Peduncle Arteries (`sy ∈ [-2.48, -3.24]`)
  const cerebellarArteries: Point2D[][] = [
    [[0.0, -2.48], [0.0, -3.22]],
    [[0.18, -2.54], [0.66, -2.62], [1.10, -2.76]],
    [[-0.18, -2.54], [-0.66, -2.62], [-1.10, -2.76]],
    [[0.18, -2.80], [0.64, -2.88], [1.04, -3.00]],
    [[-0.18, -2.80], [-0.64, -2.88], [-1.04, -3.00]],
    [[0.16, -3.06], [0.52, -3.14], [0.78, -3.20]],
    [[-0.16, -3.06], [-0.52, -3.14], [-0.78, -3.20]],
  ];
  for (const chain of cerebellarArteries) {
    arteries.push({
      points: chain,
      domainId: "occipital",
      accent: "primary",
      weight: "primary",
    });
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

  // Secondary undulating cortical gyri/sulci folds (broad, cohesive organic crowns)
  const warpX = ax * 1.95 + 0.38 * Math.sin(sy * 1.25);
  const warpY = sy * 1.65 + 0.32 * Math.cos(ax * 1.35);
  const foldA = Math.pow(Math.max(0, 1 - Math.abs(Math.sin(warpX + warpY * 0.65))), 2.8);
  const foldB = Math.pow(Math.max(0, 1 - Math.abs(Math.cos(warpX * 0.72 - warpY * 1.15))), 3.0);
  const secondarySulcus = Math.min(1, foldA * 0.58 + foldB * 0.46);

  // Combine major fissures + secondary cortical folds, damped right along medial fissure rim
  const medialFade = smoothstep01(FISSURE_X + 0.04, FISSURE_X + 0.38, ax);
  const majorDepth = Math.max(centralSulcus, occipitalSulcus, sylvianSulcus);
  const combined = Math.min(1, Math.max(majorDepth * 0.96, secondarySulcus * 0.78 * medialFade));
  return combined;
}

/**
 * Compact bilateral 3D cerebellar dome tucked physically beneath the posterior
 * occipital tentorial arch (`Y ∈ [-0.54, -0.08]`, `sy ∈ [-2.32, -3.38]`, `|sx| <= 1.36`).
 */
export function evalCerebellumDomeHeight(sx: number, sy: number): number {
  const bw = Math.abs(sx) / 1.38;
  const fy = (sy + 2.86) / 0.56;
  const rad = Math.min(1, bw * bw + fy * fy);
  const mound = Math.pow(Math.max(0, 1 - rad), 0.54);
  const vermisDip = 1.0 - 0.24 * Math.exp(-Math.pow(sx / 0.20, 2));
  const foliaFold = 0.026 * Math.sin((sy + 2.36) * 28.0);
  return -0.54 + 0.44 * mound * vermisDip + foliaFold * mound;
}

/**
 * Full-volume 3D cerebral cranial vault + sculptural sulcal/gyral relief and
 * posterior occipital overhang arching above the tucked cerebellum.
 */
export function cloudCanopyDomeHeight(sx: number, sy: number): number {
  if (sy < POLE_BOT_Y) {
    return evalCerebellumDomeHeight(sx, sy);
  }

  const ax = Math.abs(sx);
  const nx = sx / 3.08;
  const ny = (sy - 0.28) / 3.85;
  const r2 = Math.min(1, nx * nx + ny * ny);
  const macroDome = Math.pow(Math.max(0, 1 - r2), 0.52);

  // Plump bilateral hemisphere crowns + posterior occipital overhang above cerebellum
  const bilateralCrown =
    0.56 * Math.exp(-Math.pow((ax - 1.12) / 1.28, 2) - Math.pow((sy - 0.38) / 2.85, 2));
  const temporalBulge =
    0.36 * Math.exp(-Math.pow((ax - 2.18) / 0.88, 2) - Math.pow((sy + 0.08) / 1.62, 2));
  const occipitalOverhang =
    0.54 * Math.exp(-Math.pow((sy + 2.86) / 0.78, 2)) * Math.exp(-Math.pow(ax / 2.15, 2));

  // Cohesive rounded interhemispheric longitudinal canyon right up to sx -> FISSURE_X
  const canyonDip = 0.34 + 0.66 * (1 - Math.exp(-Math.pow(Math.max(0, ax - 0.075) / 0.32, 2)));

  // Smoothly sculpted 3D sulcal valleys (-0.23) & domed gyral crowns (+0.17)
  const edgeDamp = Math.min(1, macroDome * 1.45);
  const sulcus = evalSulcusDepth(sx, sy);
  const gyralSculpt = (0.17 * (1 - sulcus) - 0.23 * sulcus) * edgeDamp;

  const baseHeight =
    (2.56 * macroDome + bilateralCrown + temporalBulge + occipitalOverhang) * canyonDip;
  const hemisphereHeight = Math.max(0.16, baseHeight + gyralSculpt);

  // Softly sloping shoulder around the narrow fusiform thalamic cleft
  const cleftDist = Math.hypot(
    ax / (THALAMIC_CLEFT_HALF_X + 0.16),
    (sy - THALAMIC_CLEFT_CENTER_Y) / (THALAMIC_CLEFT_HALF_Y + 0.16)
  );
  const cleftSoft = 1 - smoothstep01(0.65, 1.35, cleftDist);
  const medialShoulder = 0.44 - 0.08 * cleftSoft;

  return Math.max(
    0.16,
    hemisphereHeight * (1 - cleftSoft * 0.45) + medialShoulder * (cleftSoft * 0.45)
  );
}

/**
 * Anatomical ventral floor curvature:
 * deep undercut lateral temporal lobes, rounded orbital frontal base,
 * and posterior occipital tentorium arching cleanly above the tucked cerebellum.
 */
export function evalCorticalVentralFloor(
  sx: number,
  sy: number,
  isCerebellum = false
): number {
  if (isCerebellum) {
    return -1.26 + 0.20 * Math.min(1, Math.pow(sx / 1.36, 2));
  }
  const ax = Math.abs(sx);
  const temporalDrop =
    -0.52 *
    Math.exp(-Math.pow((ax - 1.92) / 1.02, 2) - Math.pow((sy + 0.12) / 1.52, 2));
  const orbitalCurve = -0.14 * smoothstep01(0.8, 3.2, sy);
  const occipitalTentorium = 0.58 * smoothstep01(1.75, 3.15, -sy);
  const floor = -0.96 + temporalDrop + orbitalCurve + occipitalTentorium;
  return Math.max(-1.48, Math.min(-0.34, floor));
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

  // 3. Tucked Cerebellar Folia Synaptic Arcs (`sy ∈ [-2.54, -3.20]`)
  for (let folia = 0; folia < 5; folia++) {
    const syBase = -2.54 - folia * 0.145;
    const span = 1.24 - folia * 0.11;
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

// ── True 3D Domain-Warped Meandering Gyri & Anatomical Domain Classifier ────

const GRAD3: readonly [number, number, number][] = [
  [1, 1, 0],
  [-1, 1, 0],
  [1, -1, 0],
  [-1, -1, 0],
  [1, 0, 1],
  [-1, 0, 1],
  [1, 0, -1],
  [-1, 0, -1],
  [0, 1, 1],
  [0, -1, 1],
  [0, 1, -1],
  [0, -1, -1],
];

function hashGrid3(ix: number, iy: number, iz: number): number {
  let h =
    Math.imul(ix, 374761393) +
    Math.imul(iy, 668265263) +
    Math.imul(iz, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) % 12;
}

function fade5(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function gradDot3(idx: number, x: number, y: number, z: number): number {
  const g = GRAD3[idx];
  return g[0] * x + g[1] * y + g[2] * z;
}

/** Deterministic C²-smooth 3D gradient noise returning values in `[-1, +1]`. */
export function noise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const u = fade5(fx);
  const v = fade5(fy);
  const w = fade5(fz);

  const n000 = gradDot3(hashGrid3(ix, iy, iz), fx, fy, fz);
  const n100 = gradDot3(hashGrid3(ix + 1, iy, iz), fx - 1, fy, fz);
  const n010 = gradDot3(hashGrid3(ix, iy + 1, iz), fx, fy - 1, fz);
  const n110 = gradDot3(hashGrid3(ix + 1, iy + 1, iz), fx - 1, fy - 1, fz);
  const n001 = gradDot3(hashGrid3(ix, iy, iz + 1), fx, fy, fz - 1);
  const n101 = gradDot3(hashGrid3(ix + 1, iy, iz + 1), fx - 1, fy, fz - 1);
  const n011 = gradDot3(hashGrid3(ix, iy + 1, iz + 1), fx, fy - 1, fz - 1);
  const n111 = gradDot3(hashGrid3(ix + 1, iy + 1, iz + 1), fx - 1, fy - 1, fz - 1);

  const nx00 = lerpNum(n000, n100, u);
  const nx10 = lerpNum(n010, n110, u);
  const nx01 = lerpNum(n001, n101, u);
  const nx11 = lerpNum(n011, n111, u);
  const nxy0 = lerpNum(nx00, nx10, v);
  const nxy1 = lerpNum(nx01, nx11, v);
  return Math.max(-1, Math.min(1, lerpNum(nxy0, nxy1, w) * 1.18));
}

/**
 * 2-pass domain-warped 3D cortical convolution heightfield + anatomical fissures
 * (Sylvian & Central), producing tubular S-curved gyri crowns & narrow dark sulcal valleys.
 */
export function eval3DCorticalGyri(
  px: number,
  py: number,
  pz: number,
  sign: -1 | 1
): { disp: number; sulcusDepth: number } {
  const sx = px + (sign > 0 ? 0.37 : 0);
  const sy = py;
  const sz = pz;

  const w1x = noise3D(sx * 0.54, sy * 0.54, sz * 0.54);
  const w1y = noise3D(sx * 0.54 + 5.2, sy * 0.54 + 1.3, sz * 0.54 + 8.7);
  const w1z = noise3D(sx * 0.54 + 9.1, sy * 0.54 + 7.4, sz * 0.54 + 2.9);

  const wx = sx + 0.72 * w1x;
  const wy = sy + 0.72 * w1y;
  const wz = sz + 0.72 * w1z;

  // Smooth single-field 2-harmonic tubular gyri + narrow sulcal valleys
  const raw =
    noise3D(wx * 1.06, wy * 1.08, wz * 1.04) +
    0.24 * noise3D(wx * 1.82 + 11.3, wy * 1.82 + 4.7, wz * 1.82 + 8.1);
  const fold = Math.abs(raw);
  const sulcus = 1 - smoothstep01(0.0, 0.24, fold);
  const crown = Math.pow(smoothstep01(0.03, 0.58, fold), 0.55);

  // Major 3D anatomical fissures: Sylvian (lateral) & Central
  const ySyl = -0.32 + 0.38 * ((pz + 1.15) / 2.35);
  const sylvianCrease =
    Math.exp(-Math.pow((py - ySyl) / 0.16, 2)) *
    smoothstep01(1.15, 1.75, Math.abs(px)) *
    smoothstep01(-1.65, -1.05, pz) *
    (1 - smoothstep01(0.85, 1.35, pz));

  const zCent = 0.2 - 0.22 * Math.abs(px) + 0.14 * py;
  const centralCrease =
    Math.exp(-Math.pow((pz - zCent) / 0.15, 2)) * smoothstep01(-0.2, 0.35, py);

  const medialDamp = smoothstep01(0.08, 0.3, Math.abs(px));
  const sulcusDepth = Math.min(
    1,
    Math.max(sylvianCrease, centralCrease * 0.9, sulcus * medialDamp)
  );
  const disp =
    (0.155 * crown - 0.165 * sulcus) * medialDamp -
    0.22 * sylvianCrease -
    0.12 * centralCrease;

  return { disp, sulcusDepth };
}

/**
 * 3D anatomical lobe classifier for pointer hover & click routing on the sculpted cortex & armor.
 * Local coordinates: `-lz` = anterior frontal, `+lz` = posterior occipital, `+ly` = dorsal up.
 */
export function classifyCorticalDomain3D(
  lx: number,
  ly: number,
  lz: number
): BrainContourDomainId {
  const ax = Math.abs(lx);
  if (ax < 0.72 && Math.abs(lz) < 0.95 && ly > 0.75) {
    return "hub";
  }
  if (lz > 1.62 + 0.18 * ly) {
    return "occipital";
  }
  const ySyl = -0.32 + 0.38 * ((lz + 1.15) / 2.35);
  if (ax > 1.05 && ly < ySyl + 0.16 && lz > -1.65 && lz < 1.62) {
    return "temporal";
  }
  if (lz < 0.18 - 0.22 * ax + 0.14 * ly) {
    return "frontal";
  }
  return "parietal";
}

// ── Shared Hero Stage Layout & Pure Typed-Array 3D Mesh Builders ───────────

export function computeHeroStageLayout(
  width: number,
  height: number
): HeroStageLayout {
  const W = Math.max(1, width);
  const H = Math.max(1, height);
  const aspect = W / H;
  const sideBySide = smoothstep01(1040, 1280, W) * smoothstep01(1.18, 1.44, aspect);
  const midWidth = smoothstep01(620, 980, W) * (1 - sideBySide);
  const dxPx = sideBySide * (W * 0.22) + midWidth * (W * 0.1);
  const dyPx = sideBySide * (H * 0.03) + (1 - sideBySide) * (H * 0.19);
  const baseScale = 1.04 * sideBySide + 1.36 * (1 - sideBySide);
  const distScale = Math.max(baseScale, 0.8 / Math.max(0.28, aspect));
  const sizePx = H / distScale;
  return {
    dxPx,
    dyPx,
    distScale,
    sizePx,
    leftPx: W * 0.5 + dxPx - sizePx * 0.5,
    topPx: H * 0.5 + dyPx - sizePx * 0.5,
  };
}

const DOMAIN_INDEX_LUT: Record<BrainContourDomainId, 0 | 1 | 2 | 3 | 4> = {
  frontal: 0,
  parietal: 1,
  temporal: 2,
  occipital: 3,
  hub: 4,
};

function smoothstepSigned(edge0: number, edge1: number, x: number): number {
  const span = edge1 - edge0;
  if (Math.abs(span) < 1e-6) return x >= edge0 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / span));
  return t * t * (3 - 2 * t);
}

function buildWeldedCubeSphereData(res: number): {
  unitDirs: Float32Array;
  indices: Uint32Array;
} {
  const vertMap = new Map<string, number>();
  const dirs: number[] = [];
  const indices: number[] = [];

  const getVert = (ix: number, iy: number, iz: number): number => {
    const key = `${ix}_${iy}_${iz}`;
    const existing = vertMap.get(key);
    if (existing !== undefined) return existing;
    const fx = (ix / res) * 2 - 1;
    const fy = (iy / res) * 2 - 1;
    const fz = (iz / res) * 2 - 1;
    const len = Math.max(1e-6, Math.hypot(fx, fy, fz));
    const idx = dirs.length / 3;
    dirs.push(fx / len, fy / len, fz / len);
    vertMap.set(key, idx);
    return idx;
  };

  type FaceSpec = (iu: number, iv: number) => [number, number, number];
  const faces: FaceSpec[] = [
    (iu, iv) => [iu, iv, res],
    (iu, iv) => [res - iu, iv, 0],
    (iu, iv) => [res, iv, res - iu],
    (iu, iv) => [0, iv, iu],
    (iu, iv) => [iu, res, res - iv],
    (iu, iv) => [iu, 0, iv],
  ];

  for (const mapFace of faces) {
    for (let iv = 0; iv < res; iv++) {
      for (let iu = 0; iu < res; iu++) {
        const [ax, ay, az] = mapFace(iu, iv);
        const [bx, by, bz] = mapFace(iu + 1, iv);
        const [cx, cy, cz] = mapFace(iu + 1, iv + 1);
        const [dx, dy, dz] = mapFace(iu, iv + 1);

        const a = getVert(ax, ay, az);
        const b = getVert(bx, by, bz);
        const c = getVert(cx, cy, cz);
        const d = getVert(dx, dy, dz);
        indices.push(a, b, c, a, c, d);
      }
    }
  }

  return {
    unitDirs: new Float32Array(dirs),
    indices: new Uint32Array(indices),
  };
}

function computeVertexNormalsIndexed(
  positions: Float32Array,
  indices: Uint32Array
): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const iA = indices[i] * 3;
    const iB = indices[i + 1] * 3;
    const iC = indices[i + 2] * 3;
    const ax = positions[iA];
    const ay = positions[iA + 1];
    const az = positions[iA + 2];
    const cbX = positions[iC] - positions[iB];
    const cbY = positions[iC + 1] - positions[iB + 1];
    const cbZ = positions[iC + 2] - positions[iB + 2];
    const abX = ax - positions[iB];
    const abY = ay - positions[iB + 1];
    const abZ = az - positions[iB + 2];
    const nx = cbY * abZ - cbZ * abY;
    const ny = cbZ * abX - cbX * abZ;
    const nz = cbX * abY - cbY * abX;
    normals[iA] += nx;
    normals[iA + 1] += ny;
    normals[iA + 2] += nz;
    normals[iB] += nx;
    normals[iB + 1] += ny;
    normals[iB + 2] += nz;
    normals[iC] += nx;
    normals[iC + 1] += ny;
    normals[iC + 2] += nz;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (len > 1e-8) {
      const inv = 1 / len;
      normals[i] *= inv;
      normals[i + 1] *= inv;
      normals[i + 2] *= inv;
    } else {
      normals[i + 1] = 1;
    }
  }
  return normals;
}

function computeVertexNormalsNonIndexed(positions: Float32Array): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i];
    const ay = positions[i + 1];
    const az = positions[i + 2];
    const bx = positions[i + 3];
    const by = positions[i + 4];
    const bz = positions[i + 5];
    const cx = positions[i + 6];
    const cy = positions[i + 7];
    const cz = positions[i + 8];
    const cbX = cx - bx;
    const cbY = cy - by;
    const cbZ = cz - bz;
    const abX = ax - bx;
    const abY = ay - by;
    const abZ = az - bz;
    let nx = cbY * abZ - cbZ * abY;
    let ny = cbZ * abX - cbX * abZ;
    let nz = cbX * abY - cbY * abX;
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-8) {
      const inv = 1 / len;
      nx *= inv;
      ny *= inv;
      nz *= inv;
    } else {
      nx = 0;
      ny = 1;
      nz = 0;
    }
    normals[i] = nx;
    normals[i + 1] = ny;
    normals[i + 2] = nz;
    normals[i + 3] = nx;
    normals[i + 4] = ny;
    normals[i + 5] = nz;
    normals[i + 6] = nx;
    normals[i + 7] = ny;
    normals[i + 8] = nz;
  }
  return normals;
}

export function evalMacroHemispherePoint(
  ux: number,
  uy: number,
  uz: number,
  sign: -1 | 1,
  out: [number, number, number] = [0, 0, 0]
): [number, number, number] {
  const tLat = 0.5 * (sign * ux + 1);
  const tempZone =
    smoothstepSigned(0.28, 0.76, tLat) *
    smoothstepSigned(0.14, -0.34, uy) *
    Math.exp(-Math.pow((uz + 0.02) / 0.42, 2));

  const z = uz * 3.42 - 0.32 * tempZone;

  const fissureWall =
    0.075 +
    0.08 *
      Math.exp(
        -Math.pow(uz / 0.28, 2) - Math.pow((uy + 0.15) / 0.35, 2)
      );

  const polarWidth = Math.pow(Math.max(0.02, 1 - uz * uz * 0.88), 0.48);
  const crownTaper = Math.pow(
    Math.max(0.04, 1 - Math.max(0, uy) * Math.max(0, uy) * 0.5),
    0.38
  );
  const lobeWidth =
    (2.52 + 0.14 * uz - 0.22 * uz * uz + 0.24 * tempZone) *
    polarWidth *
    crownTaper;

  const xAbs =
    fissureWall +
    Math.max(0.02, lobeWidth - fissureWall) * Math.pow(Math.max(0, tLat), 0.58);
  const x = sign * xAbs;

  const dorsalProfile = Math.pow(Math.max(0, 1 - uz * uz * 0.9), 0.46);
  const medialRound = 0.76 + 0.24 * smoothstepSigned(0.0, 0.3, tLat);
  const dorsalH = (2.28 - 0.14 * uz) * dorsalProfile * medialRound;

  const orbitalLift = 0.36 * smoothstepSigned(-0.08, -0.58, uz);
  const occipitalLift = 0.32 * smoothstepSigned(0.28, 0.82, uz);
  const temporalDrop =
    -0.42 * tempZone -
    0.22 *
      Math.exp(-Math.pow((uz - 0.05) / 0.44, 2)) *
      smoothstepSigned(0.2, 0.72, tLat);
  const ventralDepth = Math.max(
    0.28,
    (0.94 - orbitalLift - occipitalLift - temporalDrop) *
      Math.pow(Math.max(0.04, 1 - uz * uz * 0.86), 0.42)
  );

  const y =
    (uy >= 0
      ? Math.pow(uy, 0.78) * dorsalH
      : -Math.pow(-uy, 0.76) * ventralDepth) -
    0.06 * uz +
    0.12;

  out[0] = x;
  out[1] = y;
  out[2] = z;
  return out;
}

function evalMacroSurfaceNormalVec(
  ux: number,
  uy: number,
  uz: number,
  sign: -1 | 1
): [number, number, number] {
  const eps = 0.008;
  let tx = -uz;
  let ty = 0;
  let tz = ux;
  let tLen = Math.hypot(tx, ty, tz);
  if (tLen < 1e-2) {
    tx = 1;
    ty = 0;
    tz = 0;
    tLen = 1;
  }
  tx /= tLen;
  ty /= tLen;
  tz /= tLen;

  const bLen = Math.max(1e-6, Math.hypot(ux, uy, uz));
  const bx = ux / bLen;
  const by = uy / bLen;
  const bz = uz / bLen;

  // tanV = normalize(baseDir x tanU)
  let vx = by * tz - bz * ty;
  let vy = bz * tx - bx * tz;
  let vz = bx * ty - by * tx;
  const vLen = Math.max(1e-6, Math.hypot(vx, vy, vz));
  vx /= vLen;
  vy /= vLen;
  vz /= vLen;

  const normDir = (dx: number, dy: number, dz: number): [number, number, number] => {
    const l = Math.max(1e-6, Math.hypot(dx, dy, dz));
    return [dx / l, dy / l, dz / l];
  };

  const dU = normDir(bx + tx * eps, by + ty * eps, bz + tz * eps);
  const dU0 = normDir(bx - tx * eps, by - ty * eps, bz - tz * eps);
  const dV = normDir(bx + vx * eps, by + vy * eps, bz + vz * eps);
  const dV0 = normDir(bx - vx * eps, by - vy * eps, bz - vz * eps);

  const p1 = evalMacroHemispherePoint(dU[0], dU[1], dU[2], sign);
  const p2 = evalMacroHemispherePoint(dU0[0], dU0[1], dU0[2], sign);
  const p3 = evalMacroHemispherePoint(dV[0], dV[1], dV[2], sign);
  const p4 = evalMacroHemispherePoint(dV0[0], dV0[1], dV0[2], sign);

  const uxv = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const vxv = [p3[0] - p4[0], p3[1] - p4[1], p3[2] - p4[2]];
  let nx = uxv[1] * vxv[2] - uxv[2] * vxv[1];
  let ny = uxv[2] * vxv[0] - uxv[0] * vxv[2];
  let nz = uxv[0] * vxv[1] - uxv[1] * vxv[0];
  if (nx * bx + ny * by + nz * bz < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const nLen = Math.max(1e-6, Math.hypot(nx, ny, nz));
  return [nx / nLen, ny / nLen, nz / nLen];
}

export interface HemisphereMeshData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  sulcusDepths: Float32Array;
  domainIndices: Float32Array;
  indices: Uint32Array;
}

export function buildHemisphereMeshData(
  sign: -1 | 1,
  res = 56
): HemisphereMeshData {
  const { unitDirs, indices } = buildWeldedCubeSphereData(res);
  const vertCount = unitDirs.length / 3;
  const macroPos = new Float32Array(vertCount * 3);
  const pt: [number, number, number] = [0, 0, 0];

  for (let i = 0; i < vertCount; i++) {
    evalMacroHemispherePoint(
      unitDirs[i * 3],
      unitDirs[i * 3 + 1],
      unitDirs[i * 3 + 2],
      sign,
      pt
    );
    macroPos[i * 3] = pt[0];
    macroPos[i * 3 + 1] = pt[1];
    macroPos[i * 3 + 2] = pt[2];
  }

  const macroNorm = computeVertexNormalsIndexed(macroPos, indices);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const sulcusDepths = new Float32Array(vertCount);
  const domainIndices = new Float32Array(vertCount);

  for (let i = 0; i < vertCount; i++) {
    const mx = macroPos[i * 3];
    const my = macroPos[i * 3 + 1];
    const mz = macroPos[i * 3 + 2];
    const nx = macroNorm[i * 3];
    const ny = macroNorm[i * 3 + 1];
    const nz = macroNorm[i * 3 + 2];

    const { disp, sulcusDepth } = eval3DCorticalGyri(mx, my, mz, sign);
    positions[i * 3] = mx + nx * disp;
    positions[i * 3 + 1] = my + ny * disp;
    positions[i * 3 + 2] = mz + nz * disp;

    sulcusDepths[i] = sulcusDepth;
    domainIndices[i] = DOMAIN_INDEX_LUT[classifyCorticalDomain3D(mx, my, mz)];
    uvs[i * 2] = Math.max(0, Math.min(1, (mx + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN));
    uvs[i * 2 + 1] = Math.max(0, Math.min(1, (-mz + BRAIN_HALF_EXTENT) / BRAIN_WORLD_SPAN));
  }

  const normals = computeVertexNormalsIndexed(positions, indices);
  return { positions, normals, uvs, sulcusDepths, domainIndices, indices };
}

export interface CerebellumMeshData {
  positions: Float32Array;
  normals: Float32Array;
  sulcusDepths: Float32Array;
  indices: Uint32Array;
}

export function buildCerebellumMeshData(res = 20): CerebellumMeshData {
  const { unitDirs, indices } = buildWeldedCubeSphereData(res);
  const count = unitDirs.length / 3;
  const rawPos = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const ux = unitDirs[i * 3];
    const uy = unitDirs[i * 3 + 1];
    const uz = unitDirs[i * 3 + 2];
    const vermisPinch = 1 - 0.24 * Math.exp(-Math.pow(ux / 0.22, 2));
    rawPos[i * 3] = ux * 1.36;
    rawPos[i * 3 + 1] = -0.96 + uy * 0.44 * vermisPinch;
    rawPos[i * 3 + 2] = 1.98 + uz * 0.64 * vermisPinch;
  }

  const rawNorm = computeVertexNormalsIndexed(rawPos, indices);
  const positions = new Float32Array(count * 3);
  const sulcusDepths = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const px = rawPos[i * 3];
    const py = rawPos[i * 3 + 1];
    const pz = rawPos[i * 3 + 2];
    const wave = Math.sin(py * 26.0 + pz * 4.0);
    const disp = 0.028 * wave;
    positions[i * 3] = px + rawNorm[i * 3] * disp;
    positions[i * 3 + 1] = py + rawNorm[i * 3 + 1] * disp;
    positions[i * 3 + 2] = pz + rawNorm[i * 3 + 2] * disp;
    sulcusDepths[i] = 0.5 - 0.5 * wave;
  }

  const normals = computeVertexNormalsIndexed(positions, indices);
  return { positions, normals, sulcusDepths, indices };
}

export interface ThalamusGemMeshData {
  gemPositions: Float32Array;
  gemNormals: Float32Array;
  innerPositions: Float32Array;
  innerNormals: Float32Array;
}

export function buildThalamusGemMeshData(scale = 1.38): ThalamusGemMeshData {
  const rx = 0.2 * scale;
  const rz = 0.34 * scale;
  const ringPoint = (
    angle: number,
    radScale: number,
    y: number
  ): [number, number, number] => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const diagBoost = 1 - 0.12 * Math.abs(Math.sin(angle * 2));
    return [c * rx * radScale * diagBoost, y * scale, s * rz * radScale * diagBoost];
  };

  const segments = 8;
  const tablePts: [number, number, number][] = [];
  const starPts: [number, number, number][] = [];
  const girdlePts: [number, number, number][] = [];

  for (let i = 0; i < segments; i++) {
    const aMain = (i / segments) * Math.PI * 2;
    const aHalf = ((i + 0.5) / segments) * Math.PI * 2;
    tablePts.push(ringPoint(aMain, 0.44, 0.12));
    starPts.push(ringPoint(aHalf, 0.74, 0.075));
    girdlePts.push(ringPoint(aMain, 1.0, 0.006));
  }

  const triVerts: number[] = [];
  const pushTri = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number]
  ) => {
    triVerts.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
  };

  const tableCenter: [number, number, number] = [0, 0.12 * scale, 0];
  const culetApex: [number, number, number] = [0, -0.1 * scale, 0];

  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;
    const t0 = tablePts[i];
    const t1 = tablePts[next];
    const s0 = starPts[i];
    const g0 = girdlePts[i];
    const g1 = girdlePts[next];

    pushTri(tableCenter, t1, t0);
    pushTri(t0, t1, s0);
    pushTri(t0, s0, g0);
    pushTri(t1, g1, s0);
    pushTri(s0, g1, g0);
    pushTri(g0, g1, culetApex);
  }

  const gemPositions = new Float32Array(triVerts);
  const gemNormals = computeVertexNormalsNonIndexed(gemPositions);

  const innerPositions = new Float32Array(gemPositions.length);
  for (let i = 0; i < gemPositions.length; i++) {
    innerPositions[i] = gemPositions[i] * 0.58;
  }
  const innerNormals = computeVertexNormalsNonIndexed(innerPositions);

  return { gemPositions, gemNormals, innerPositions, innerNormals };
}

function evalCatmullRomCentripetal(
  pts: readonly [number, number, number][],
  u: number,
  out: [number, number, number]
): void {
  const n = pts.length;
  if (n < 2) {
    out[0] = pts[0]?.[0] ?? 0;
    out[1] = pts[0]?.[1] ?? 0;
    out[2] = pts[0]?.[2] ?? 0;
    return;
  }
  const clamped = Math.max(0, Math.min(1, u));
  const scaled = clamped * (n - 1);
  const seg = Math.min(n - 2, Math.floor(scaled));
  const t = scaled - seg;

  const p0 = pts[Math.max(0, seg - 1)];
  const p1 = pts[seg];
  const p2 = pts[seg + 1];
  const p3 = pts[Math.min(n - 1, seg + 2)];

  const dist = (a: readonly [number, number, number], b: readonly [number, number, number]) =>
    Math.max(1e-4, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));

  const dt0 = Math.sqrt(dist(p0, p1));
  const dt1 = Math.sqrt(dist(p1, p2));
  const dt2 = Math.sqrt(dist(p2, p3));

  const t0 = -dt0;
  const t1 = 0;
  const t2 = dt1;
  const t3 = dt1 + dt2;
  const tt = t1 + t * (t2 - t1);

  for (let k = 0; k < 3; k++) {
    const a1 = ((t1 - tt) / (t1 - t0)) * p0[k] + ((tt - t0) / (t1 - t0)) * p1[k];
    const a2 = ((t2 - tt) / (t2 - t1)) * p1[k] + ((tt - t1) / (t2 - t1)) * p2[k];
    const a3 = ((t3 - tt) / (t3 - t2)) * p2[k] + ((tt - t2) / (t3 - t2)) * p3[k];

    const b1 = ((t2 - tt) / (t2 - t0)) * a1 + ((tt - t0) / (t2 - t0)) * a2;
    const b2 = ((t3 - tt) / (t3 - t1)) * a2 + ((tt - t1) / (t3 - t1)) * a3;

    out[k] = ((t2 - tt) / (t2 - t1)) * b1 + ((tt - t1) / (t2 - t1)) * b2;
  }
}

function buildPureTaperedTubeNonIndexed(
  ctrlPts: readonly [number, number, number][],
  tubularSegs: number,
  radialSegs: number,
  rStart: number,
  rEnd: number
): { positions: Float32Array; normals: Float32Array; uvs: Float32Array } {
  const ringStride = radialSegs + 1;
  const centers: [number, number, number][] = [];
  const tangents: [number, number, number][] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const p: [number, number, number] = [0, 0, 0];
    evalCatmullRomCentripetal(ctrlPts, i / tubularSegs, p);
    centers.push(p);
  }
  for (let i = 0; i <= tubularSegs; i++) {
    const prev = centers[Math.max(0, i - 1)];
    const next = centers[Math.min(tubularSegs, i + 1)];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const dz = next[2] - prev[2];
    const l = Math.max(1e-6, Math.hypot(dx, dy, dz));
    tangents.push([dx / l, dy / l, dz / l]);
  }

  // Parallel-transport framing along tube
  const normalsArr: [number, number, number][] = [];
  const binormalsArr: [number, number, number][] = [];
  const t0 = tangents[0];
  let nx = Math.abs(t0[1]) < 0.9 ? 0 : 1;
  let ny = Math.abs(t0[1]) < 0.9 ? 1 : 0;
  let nz = 0;
  // n = normalize(up - (up·t)*t)
  const dot0 = nx * t0[0] + ny * t0[1] + nz * t0[2];
  nx -= dot0 * t0[0];
  ny -= dot0 * t0[1];
  nz -= dot0 * t0[2];
  const l0 = Math.max(1e-6, Math.hypot(nx, ny, nz));
  nx /= l0;
  ny /= l0;
  nz /= l0;

  for (let i = 0; i <= tubularSegs; i++) {
    const ti = tangents[i];
    if (i > 0) {
      const dot = nx * ti[0] + ny * ti[1] + nz * ti[2];
      nx -= dot * ti[0];
      ny -= dot * ti[1];
      nz -= dot * ti[2];
      const l = Math.max(1e-6, Math.hypot(nx, ny, nz));
      nx /= l;
      ny /= l;
      nz /= l;
    }
    const bx = ti[1] * nz - ti[2] * ny;
    const by = ti[2] * nx - ti[0] * nz;
    const bz = ti[0] * ny - ti[1] * nx;
    normalsArr.push([nx, ny, nz]);
    binormalsArr.push([bx, by, bz]);
  }

  const ringPos = new Float32Array((tubularSegs + 1) * ringStride * 3);
  const ringNorm = new Float32Array((tubularSegs + 1) * ringStride * 3);
  const ringUv = new Float32Array((tubularSegs + 1) * ringStride * 2);

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const rad = rStart + (rEnd - rStart) * t;
    const c = centers[i];
    const fn = normalsArr[i];
    const fb = binormalsArr[i];

    for (let j = 0; j <= radialSegs; j++) {
      const vFrac = j / radialSegs;
      const theta = vFrac * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const rnx = cosT * fn[0] + sinT * fb[0];
      const rny = cosT * fn[1] + sinT * fb[1];
      const rnz = cosT * fn[2] + sinT * fb[2];

      const idx = i * ringStride + j;
      ringPos[idx * 3] = c[0] + rad * rnx;
      ringPos[idx * 3 + 1] = c[1] + rad * rny;
      ringPos[idx * 3 + 2] = c[2] + rad * rnz;
      ringNorm[idx * 3] = rnx;
      ringNorm[idx * 3 + 1] = rny;
      ringNorm[idx * 3 + 2] = rnz;
      ringUv[idx * 2] = t;
      ringUv[idx * 2 + 1] = vFrac;
    }
  }

  const triVertCount = tubularSegs * radialSegs * 6;
  const positions = new Float32Array(triVertCount * 3);
  const normals = new Float32Array(triVertCount * 3);
  const uvs = new Float32Array(triVertCount * 2);
  let ptr = 0;

  const emit = (vi: number) => {
    positions[ptr * 3] = ringPos[vi * 3];
    positions[ptr * 3 + 1] = ringPos[vi * 3 + 1];
    positions[ptr * 3 + 2] = ringPos[vi * 3 + 2];
    normals[ptr * 3] = ringNorm[vi * 3];
    normals[ptr * 3 + 1] = ringNorm[vi * 3 + 1];
    normals[ptr * 3 + 2] = ringNorm[vi * 3 + 2];
    uvs[ptr * 2] = ringUv[vi * 2];
    uvs[ptr * 2 + 1] = ringUv[vi * 2 + 1];
    ptr++;
  };

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      emit(a);
      emit(b);
      emit(d);
      emit(b);
      emit(c);
      emit(d);
    }
  }

  return { positions, normals, uvs };
}

export interface VentralLightStringsMeshData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  strandHashes: Float32Array;
}

export function buildVentralLightStringsMeshData(): VentralLightStringsMeshData {
  const parts: Array<{
    positions: Float32Array;
    normals: Float32Array;
    uvs: Float32Array;
    hash: number;
  }> = [];

  const pushTube = (
    ctrlPts: readonly [number, number, number][],
    rStart: number,
    rEnd: number,
    seed: number
  ) => {
    const built = buildPureTaperedTubeNonIndexed(ctrlPts, 32, 7, rStart, rEnd);
    parts.push({ ...built, hash: seededRandom(seed) });
  };

  // A. 6 Under-Base Catenary Light Loops
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tier = Math.floor(i / 2);
    const sx = side * (0.48 + tier * 0.42);
    const sz = -1.65 + tier * 0.72;
    const sy = -0.34 - tier * 0.18;

    const ex = side * (0.12 + tier * 0.1);
    const ez = 0.48 + tier * 0.18;
    const ey = -1.16 - tier * 0.06;

    const mid1: [number, number, number] = [
      sx * 0.85,
      Math.min(sy, ey) - 0.44 - tier * 0.14,
      (sz + ez) * 0.5 - 0.2,
    ];
    const mid2: [number, number, number] = [
      ex * 1.35,
      Math.min(sy, ey) - 0.58 - tier * 0.12,
      (sz + ez) * 0.5 + 0.22,
    ];
    pushTube([[sx, sy, sz], mid1, mid2, [ex, ey, ez]], 0.017, 0.012, 100 + i * 31);
  }

  // B. 20 5-Point S-Curved Descending Bioluminescent Light-Strings
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const angle = (t - 0.5) * Math.PI * 1.45 + (seededRandom(i * 19.3) - 0.5) * 0.22;
    const rad = 0.08 + seededRandom(i * 43.1) * 0.24;
    const rx = Math.sin(angle) * rad;
    const rz = 0.54 + Math.cos(angle) * rad * 0.85;
    const ry = -1.14 - seededRandom(i * 11.7) * 0.24;

    const length = 2.2 + seededRandom(i * 67.9) * 1.55;
    const sAmpX = (0.18 + seededRandom(i * 23.7) * 0.26) * Math.sign(Math.sin(angle) || 1);
    const sAmpZ = 0.14 + seededRandom(i * 53.3) * 0.28;
    const driftX = (seededRandom(i * 31.1) - 0.5) * 0.28 + Math.sin(angle) * 0.22;
    const driftZ = 0.22 + seededRandom(i * 71.9) * 0.36;

    const p0: [number, number, number] = [rx, ry, rz];
    const p1: [number, number, number] = [
      rx + driftX * 0.22 + sAmpX * 0.45,
      ry - length * 0.24,
      rz + driftZ * 0.22 - sAmpZ * 0.35,
    ];
    const p2: [number, number, number] = [
      rx + driftX * 0.52 - sAmpX * 0.65,
      ry - length * 0.5,
      rz + driftZ * 0.52 + sAmpZ * 0.45,
    ];
    const p3: [number, number, number] = [
      rx + driftX * 0.82 + sAmpX * 0.5,
      ry - length * 0.76,
      rz + driftZ * 0.78 - sAmpZ * 0.25,
    ];
    const p4: [number, number, number] = [
      rx + driftX,
      ry - length,
      rz + driftZ + sAmpZ * 0.35,
    ];

    pushTube([p0, p1, p2, p3, p4], 0.024, 0.0045, 400 + i * 37);
  }

  let totalVerts = 0;
  for (const part of parts) totalVerts += part.positions.length / 3;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const strandHashes = new Float32Array(totalVerts);

  let offset = 0;
  for (const part of parts) {
    const cnt = part.positions.length / 3;
    positions.set(part.positions, offset * 3);
    normals.set(part.normals, offset * 3);
    uvs.set(part.uvs, offset * 2);
    strandHashes.fill(part.hash, offset, offset + cnt);
    offset += cnt;
  }

  return { positions, normals, uvs, strandHashes };
}

export interface ArmorMeshData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  domainIndices: Float32Array;
  bevelMasks: Float32Array;
}

function buildArmorPatchNonIndexed(opts: {
  uSteps: number;
  vSteps: number;
  sign: -1 | 1;
  evalUnitDir: (u: number, v: number) => [number, number, number];
}): ArmorMeshData {
  const { uSteps, vSteps, sign, evalUnitDir } = opts;
  const vPositions: number[] = [];
  const vUvs: number[] = [];
  const vDomains: number[] = [];
  const vBevels: number[] = [];
  const indices: number[] = [];

  const gridNormals: [number, number, number][] = [];
  const gridMacro: [number, number, number][] = [];
  const gridEndTapers: number[] = [];
  const topOffset = 0.145;
  const midOffset = 0.115;
  const baseOffset = -0.02;

  const pushTri = (a: number, b: number, c: number, refN: readonly [number, number, number]) => {
    const ax = vPositions[a * 3];
    const ay = vPositions[a * 3 + 1];
    const az = vPositions[a * 3 + 2];
    const ux = vPositions[b * 3] - ax;
    const uy = vPositions[b * 3 + 1] - ay;
    const uz = vPositions[b * 3 + 2] - az;
    const vx = vPositions[c * 3] - ax;
    const vy = vPositions[c * 3 + 1] - ay;
    const vz = vPositions[c * 3 + 2] - az;
    const cx = uy * vz - uz * vy;
    const cy = uz * vx - ux * vz;
    const cz = ux * vy - uy * vx;
    if (cx * refN[0] + cy * refN[1] + cz * refN[2] >= 0) {
      indices.push(a, b, c);
    } else {
      indices.push(a, c, b);
    }
  };

  const stride = uSteps + 1;
  for (let iv = 0; iv <= vSteps; iv++) {
    const v = iv / vSteps;
    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      const [ux, uy, uz] = evalUnitDir(u, v);
      const pMacro = evalMacroHemispherePoint(ux, uy, uz, sign);
      const nMacro = evalMacroSurfaceNormalVec(ux, uy, uz, sign);
      const endTaper =
        0.35 +
        0.65 * smoothstepSigned(0.0, 0.12, u) * smoothstepSigned(1.0, 0.88, u);
      gridMacro.push(pMacro);
      gridNormals.push(nMacro);
      gridEndTapers.push(endTaper);

      vPositions.push(
        pMacro[0] + nMacro[0] * topOffset * endTaper,
        pMacro[1] + nMacro[1] * topOffset * endTaper,
        pMacro[2] + nMacro[2] * topOffset * endTaper
      );
      vUvs.push(u, v);
      vDomains.push(
        DOMAIN_INDEX_LUT[classifyCorticalDomain3D(pMacro[0], pMacro[1], pMacro[2])]
      );
      vBevels.push(1.0);
    }
  }

  for (let iv = 0; iv < vSteps; iv++) {
    for (let iu = 0; iu < uSteps; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu + 1;
      const d = (iv + 1) * stride + iu;
      pushTri(a, b, c, gridNormals[a]);
      pushTri(a, c, d, gridNormals[a]);
    }
  }

  const ringGridIndices: number[] = [];
  for (let iu = 0; iu < uSteps; iu++) ringGridIndices.push(iu);
  for (let iv = 0; iv < vSteps; iv++) ringGridIndices.push(iv * stride + uSteps);
  for (let iu = uSteps; iu > 0; iu--) ringGridIndices.push(vSteps * stride + iu);
  for (let iv = vSteps; iv > 0; iv--) ringGridIndices.push(iv * stride);

  const ringCount = ringGridIndices.length;
  let rcx = 0;
  let rcy = 0;
  let rcz = 0;
  for (const gIdx of ringGridIndices) {
    rcx += gridMacro[gIdx][0];
    rcy += gridMacro[gIdx][1];
    rcz += gridMacro[gIdx][2];
  }
  rcx /= ringCount;
  rcy /= ringCount;
  rcz /= ringCount;

  const midVerts: number[] = [];
  const baseVerts: number[] = [];
  const outVecs: [number, number, number][] = [];

  for (let r = 0; r < ringCount; r++) {
    const gIdx = ringGridIndices[r];
    const pM = gridMacro[gIdx];
    const nM = gridNormals[gIdx];
    const endTaper = gridEndTapers[gIdx];
    const domIdx = vDomains[gIdx];
    const dx = pM[0] - rcx;
    const dy = pM[1] - rcy;
    const dz = pM[2] - rcz;
    const dl = Math.max(1e-6, Math.hypot(dx, dy, dz));
    const out: [number, number, number] = [dx / dl, dy / dl, dz / dl];
    outVecs.push(out);

    const midIdx = vPositions.length / 3;
    vPositions.push(
      pM[0] + nM[0] * midOffset * endTaper + out[0] * 0.018,
      pM[1] + nM[1] * midOffset * endTaper + out[1] * 0.018,
      pM[2] + nM[2] * midOffset * endTaper + out[2] * 0.018
    );
    vUvs.push(vUvs[gIdx * 2], vUvs[gIdx * 2 + 1]);
    vDomains.push(domIdx);
    vBevels.push(0.25);
    midVerts.push(midIdx);

    const baseIdx = vPositions.length / 3;
    vPositions.push(
      pM[0] + nM[0] * baseOffset,
      pM[1] + nM[1] * baseOffset,
      pM[2] + nM[2] * baseOffset
    );
    vUvs.push(vUvs[gIdx * 2], vUvs[gIdx * 2 + 1]);
    vDomains.push(domIdx);
    vBevels.push(0.0);
    baseVerts.push(baseIdx);
  }

  for (let r = 0; r < ringCount; r++) {
    const rNext = (r + 1) % ringCount;
    const t0 = ringGridIndices[r];
    const t1 = ringGridIndices[rNext];
    const m0 = midVerts[r];
    const m1 = midVerts[rNext];
    const b0 = baseVerts[r];
    const b1 = baseVerts[rNext];
    const refOut = outVecs[r];

    pushTri(t0, t1, m1, refOut);
    pushTri(t0, m1, m0, refOut);
    pushTri(m0, m1, b1, refOut);
    pushTri(m0, b1, b0, refOut);
  }

  const idxArr = new Uint32Array(indices);
  const posArr = new Float32Array(vPositions);
  const idxNormals = computeVertexNormalsIndexed(posArr, idxArr);

  const outCount = idxArr.length;
  const positions = new Float32Array(outCount * 3);
  const normals = new Float32Array(outCount * 3);
  const uvs = new Float32Array(outCount * 2);
  const domainIndices = new Float32Array(outCount);
  const bevelMasks = new Float32Array(outCount);

  for (let i = 0; i < outCount; i++) {
    const vi = idxArr[i];
    positions[i * 3] = posArr[vi * 3];
    positions[i * 3 + 1] = posArr[vi * 3 + 1];
    positions[i * 3 + 2] = posArr[vi * 3 + 2];
    normals[i * 3] = idxNormals[vi * 3];
    normals[i * 3 + 1] = idxNormals[vi * 3 + 1];
    normals[i * 3 + 2] = idxNormals[vi * 3 + 2];
    uvs[i * 2] = vUvs[vi * 2];
    uvs[i * 2 + 1] = vUvs[vi * 2 + 1];
    domainIndices[i] = vDomains[vi];
    bevelMasks[i] = vBevels[vi];
  }

  return { positions, normals, uvs, domainIndices, bevelMasks };
}

function buildBasisFromUp(upDir: readonly [number, number, number]): {
  right: [number, number, number];
  up: [number, number, number];
  fwd: [number, number, number];
} {
  const ul = Math.max(1e-6, Math.hypot(upDir[0], upDir[1], upDir[2]));
  const ux = upDir[0] / ul;
  const uy = upDir[1] / ul;
  const uz = upDir[2] / ul;
  const refX = Math.abs(uy) < 0.9 ? 0 : 1;
  const refY = Math.abs(uy) < 0.9 ? 1 : 0;
  const refZ = 0;
  let rx = refY * uz - refZ * uy;
  let ry = refZ * ux - refX * uz;
  let rz = refX * uy - refY * ux;
  const rl = Math.max(1e-6, Math.hypot(rx, ry, rz));
  rx /= rl;
  ry /= rl;
  rz /= rl;
  const fx = uy * rz - uz * ry;
  const fy = uz * rx - ux * rz;
  const fz = ux * ry - uy * rx;
  return { right: [rx, ry, rz], up: [ux, uy, uz], fwd: [fx, fy, fz] };
}

function buildArmorPortParts(
  sign: -1 | 1,
  evalDir: (u: number, v: number) => [number, number, number],
  u: number,
  v: number,
  radius: number
): ArmorMeshData[] {
  const [ux, uy, uz] = evalDir(u, v);
  const pos = evalMacroHemispherePoint(ux, uy, uz, sign);
  const norm = evalMacroSurfaceNormalVec(ux, uy, uz, sign);
  const endTaper =
    0.35 + 0.65 * smoothstepSigned(0.0, 0.12, u) * smoothstepSigned(1.0, 0.88, u);
  const distOff = 0.148 * endTaper + 0.004;
  const portPos: [number, number, number] = [
    pos[0] + norm[0] * distOff,
    pos[1] + norm[1] * distOff,
    pos[2] + norm[2] * distOff,
  ];
  const domIdx = DOMAIN_INDEX_LUT[classifyCorticalDomain3D(pos[0], pos[1], pos[2])];
  const { right, up, fwd } = buildBasisFromUp(norm);

  const toWorld = (lx: number, ly: number, lz: number, center: readonly [number, number, number]): [number, number, number] => [
    center[0] + right[0] * lx + up[0] * ly + fwd[0] * lz,
    center[1] + right[1] * lx + up[1] * ly + fwd[1] * lz,
    center[2] + right[2] * lx + up[2] * ly + fwd[2] * lz,
  ];
  const dirToWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
    right[0] * lx + up[0] * ly + fwd[0] * lz,
    right[1] * lx + up[1] * ly + fwd[1] * lz,
    right[2] * lx + up[2] * ly + fwd[2] * lz,
  ];

  // 1. Titanium Bezel Torus Ring (18 tubular x 10 radial segments)
  const rSeg = 10;
  const tSeg = 18;
  const tubeR = radius * 0.26;
  const ringVerts = rSeg * tSeg * 6;
  const rPos = new Float32Array(ringVerts * 3);
  const rNorm = new Float32Array(ringVerts * 3);
  const rUv = new Float32Array(ringVerts * 2);
  let rPtr = 0;

  const evalTorusPt = (
    ti: number,
    rj: number
  ): { p: [number, number, number]; n: [number, number, number] } => {
    const phi = (ti / tSeg) * Math.PI * 2;
    const theta = (rj / rSeg) * Math.PI * 2;
    const cosP = Math.cos(phi);
    const sinP = Math.sin(phi);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const lx = (radius + tubeR * cosT) * cosP;
    const ly = tubeR * sinT;
    const lz = (radius + tubeR * cosT) * sinP;
    const lnx = cosT * cosP;
    const lny = sinT;
    const lnz = cosT * sinP;
    return { p: toWorld(lx, ly, lz, portPos), n: dirToWorld(lnx, lny, lnz) };
  };

  const emitTorus = (vt: { p: [number, number, number]; n: [number, number, number] }) => {
    rPos[rPtr * 3] = vt.p[0];
    rPos[rPtr * 3 + 1] = vt.p[1];
    rPos[rPtr * 3 + 2] = vt.p[2];
    rNorm[rPtr * 3] = vt.n[0];
    rNorm[rPtr * 3 + 1] = vt.n[1];
    rNorm[rPtr * 3 + 2] = vt.n[2];
    rUv[rPtr * 2] = 0.5;
    rUv[rPtr * 2 + 1] = 0.5;
    rPtr++;
  };

  for (let ti = 0; ti < tSeg; ti++) {
    for (let rj = 0; rj < rSeg; rj++) {
      const a = evalTorusPt(ti, rj);
      const b = evalTorusPt(ti + 1, rj);
      const c = evalTorusPt(ti + 1, rj + 1);
      const d = evalTorusPt(ti, rj + 1);
      emitTorus(a);
      emitTorus(b);
      emitTorus(d);
      emitTorus(b);
      emitTorus(c);
      emitTorus(d);
    }
  }

  // 2. Recessed 22k Gold Optical Core Pin (`uv.y = -1.0`)
  const pinCenter: [number, number, number] = [
    portPos[0] - norm[0] * 0.002,
    portPos[1] - norm[1] * 0.002,
    portPos[2] - norm[2] * 0.002,
  ];
  const pRad = radius * 0.52;
  const pHalfH = 0.009;
  const cSeg = 14;
  const pinTriCount = cSeg * 4;
  const pPos = new Float32Array(pinTriCount * 3 * 3);
  const pNorm = new Float32Array(pinTriCount * 3 * 3);
  const pUv = new Float32Array(pinTriCount * 3 * 2);
  let pPtr = 0;

  const emitPinVert = (pt: [number, number, number], n: [number, number, number]) => {
    pPos[pPtr * 3] = pt[0];
    pPos[pPtr * 3 + 1] = pt[1];
    pPos[pPtr * 3 + 2] = pt[2];
    pNorm[pPtr * 3] = n[0];
    pNorm[pPtr * 3 + 1] = n[1];
    pNorm[pPtr * 3 + 2] = n[2];
    pUv[pPtr * 2] = 0.5;
    pUv[pPtr * 2 + 1] = -1.0;
    pPtr++;
  };

  const topCenter = toWorld(0, pHalfH, 0, pinCenter);
  const botCenter = toWorld(0, -pHalfH, 0, pinCenter);
  const topN = dirToWorld(0, 1, 0);
  const botN = dirToWorld(0, -1, 0);

  for (let i = 0; i < cSeg; i++) {
    const a0 = (i / cSeg) * Math.PI * 2;
    const a1 = ((i + 1) / cSeg) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const t0 = toWorld(c0 * pRad, pHalfH, s0 * pRad, pinCenter);
    const t1 = toWorld(c1 * pRad, pHalfH, s1 * pRad, pinCenter);
    const b0 = toWorld(c0 * pRad, -pHalfH, s0 * pRad, pinCenter);
    const b1 = toWorld(c1 * pRad, -pHalfH, s1 * pRad, pinCenter);
    const n0 = dirToWorld(c0, 0, s0);
    const n1 = dirToWorld(c1, 0, s1);

    emitPinVert(t0, n0);
    emitPinVert(b0, n0);
    emitPinVert(t1, n1);
    emitPinVert(b0, n0);
    emitPinVert(b1, n1);
    emitPinVert(t1, n1);
    emitPinVert(topCenter, topN);
    emitPinVert(t1, topN);
    emitPinVert(t0, topN);
    emitPinVert(botCenter, botN);
    emitPinVert(b0, botN);
    emitPinVert(b1, botN);
  }

  return [
    {
      positions: rPos,
      normals: rNorm,
      uvs: rUv,
      domainIndices: new Float32Array(ringVerts).fill(domIdx),
      bevelMasks: new Float32Array(ringVerts).fill(0.0),
    },
    {
      positions: pPos,
      normals: pNorm,
      uvs: pUv,
      domainIndices: new Float32Array(pinTriCount * 3).fill(domIdx),
      bevelMasks: new Float32Array(pinTriCount * 3).fill(1.0),
    },
  ];
}

export function buildArmorMeshData(): ArmorMeshData {
  const parts: ArmorMeshData[] = [];

  for (const sign of [-1, 1] as const) {
    const evalTemporalOccipitalArmor = (
      u: number,
      v: number
    ): [number, number, number] => {
      const uz = -0.54 + u * 1.48;
      const rSlice = Math.sqrt(Math.max(0.015, 1 - uz * uz));
      const alphaBot = -0.39 * Math.PI + 0.05 * smoothstepSigned(0.0, 0.25, u);
      const templeArch = 0.22 * Math.exp(-Math.pow((u - 0.62) / 0.24, 2));
      const mastoidRise = 0.08 * smoothstepSigned(0.32, 0.65, u);
      const occipTaper = -0.14 * smoothstepSigned(0.84, 1.0, u);
      const alphaTop = -0.12 * Math.PI + templeArch + mastoidRise + occipTaper;
      const alpha = alphaBot + v * (alphaTop - alphaBot);
      return [sign * rSlice * Math.cos(alpha), rSlice * Math.sin(alpha), uz];
    };

    parts.push(
      buildArmorPatchNonIndexed({
        uSteps: 34,
        vSteps: 12,
        sign,
        evalUnitDir: evalTemporalOccipitalArmor,
      })
    );

    const evalSubOrbitalPod = (u: number, v: number): [number, number, number] => {
      const uz = -0.88 + u * 0.42;
      const rSlice = Math.sqrt(Math.max(0.015, 1 - uz * uz));
      const alphaBot = -0.42 * Math.PI;
      const podLift = 0.1 * Math.exp(-Math.pow((u - 0.55) / 0.34, 2));
      const alphaTop = -0.18 * Math.PI + podLift;
      const alpha = alphaBot + v * (alphaTop - alphaBot);
      return [sign * rSlice * Math.cos(alpha), rSlice * Math.sin(alpha), uz];
    };

    parts.push(
      buildArmorPatchNonIndexed({
        uSteps: 18,
        vSteps: 7,
        sign,
        evalUnitDir: evalSubOrbitalPod,
      })
    );

    const templePortSpecs: readonly [number, number, number][] = [
      [0.24, 0.56, 0.048],
      [0.38, 0.44, 0.046],
      [0.54, 0.62, 0.064],
      [0.66, 0.5, 0.048],
      [0.78, 0.64, 0.052],
      [0.88, 0.52, 0.044],
    ];
    for (const [pu, pv, pr] of templePortSpecs) {
      parts.push(...buildArmorPortParts(sign, evalTemporalOccipitalArmor, pu, pv, pr));
    }

    const podPortSpecs: readonly [number, number, number][] = [
      [0.36, 0.54, 0.042],
      [0.68, 0.58, 0.048],
    ];
    for (const [pu, pv, pr] of podPortSpecs) {
      parts.push(...buildArmorPortParts(sign, evalSubOrbitalPod, pu, pv, pr));
    }
  }

  // Central tapered brainstem armor collar (open cylinder rotated X=+0.22, translated [0, -1.18, 0.58])
  const cSeg = 24;
  const rTop = 0.36;
  const rBot = 0.16;
  const halfH = 0.34;
  const cosX = Math.cos(0.22);
  const sinX = Math.sin(0.22);
  const collarVertCount = cSeg * 6;
  const cPos = new Float32Array(collarVertCount * 3);
  const cNorm = new Float32Array(collarVertCount * 3);
  const cUv = new Float32Array(collarVertCount * 2);
  let cPtr = 0;

  const xformPt = (lx: number, ly: number, lz: number): [number, number, number] => [
    lx,
    ly * cosX - lz * sinX - 1.18,
    ly * sinX + lz * cosX + 0.58,
  ];
  const xformN = (lx: number, ly: number, lz: number): [number, number, number] => {
    const ry = ly * cosX - lz * sinX;
    const rz = ly * sinX + lz * cosX;
    const l = Math.max(1e-6, Math.hypot(lx, ry, rz));
    return [lx / l, ry / l, rz / l];
  };
  const emitCollar = (pt: [number, number, number], n: [number, number, number], u: number, v: number) => {
    cPos[cPtr * 3] = pt[0];
    cPos[cPtr * 3 + 1] = pt[1];
    cPos[cPtr * 3 + 2] = pt[2];
    cNorm[cPtr * 3] = n[0];
    cNorm[cPtr * 3 + 1] = n[1];
    cNorm[cPtr * 3 + 2] = n[2];
    cUv[cPtr * 2] = u;
    cUv[cPtr * 2 + 1] = v;
    cPtr++;
  };

  const slopeY = (rBot - rTop) / (2 * halfH);
  for (let i = 0; i < cSeg; i++) {
    const u0 = i / cSeg;
    const u1 = (i + 1) / cSeg;
    const a0 = u0 * Math.PI * 2;
    const a1 = u1 * Math.PI * 2;
    const s0 = Math.sin(a0);
    const co0 = Math.cos(a0);
    const s1 = Math.sin(a1);
    const co1 = Math.cos(a1);

    const t0 = xformPt(s0 * rTop, halfH, co0 * rTop);
    const b0 = xformPt(s0 * rBot, -halfH, co0 * rBot);
    const t1 = xformPt(s1 * rTop, halfH, co1 * rTop);
    const b1 = xformPt(s1 * rBot, -halfH, co1 * rBot);
    const n0 = xformN(s0, slopeY, co0);
    const n1 = xformN(s1, slopeY, co1);

    emitCollar(t0, n0, u0, 1);
    emitCollar(b0, n0, u0, 0);
    emitCollar(t1, n1, u1, 1);
    emitCollar(b0, n0, u0, 0);
    emitCollar(b1, n1, u1, 0);
    emitCollar(t1, n1, u1, 1);
  }

  parts.push({
    positions: cPos,
    normals: cNorm,
    uvs: cUv,
    domainIndices: new Float32Array(collarVertCount).fill(3),
    bevelMasks: new Float32Array(collarVertCount).fill(0.8),
  });

  let totalVerts = 0;
  for (const p of parts) totalVerts += p.positions.length / 3;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const domainIndices = new Float32Array(totalVerts);
  const bevelMasks = new Float32Array(totalVerts);

  let offset = 0;
  for (const p of parts) {
    const cnt = p.positions.length / 3;
    positions.set(p.positions, offset * 3);
    normals.set(p.normals, offset * 3);
    uvs.set(p.uvs, offset * 2);
    domainIndices.set(p.domainIndices, offset);
    bevelMasks.set(p.bevelMasks, offset);
    offset += cnt;
  }

  return { positions, normals, uvs, domainIndices, bevelMasks };
}

export interface InternalNeuralArborMeshData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  domainIndices: Float32Array;
  branchHashes: Float32Array;
  synapsePositions: Float32Array;
  synapseAccents: Float32Array;
  synapseDomains: Float32Array;
  synapsePhases: Float32Array;
}

export function buildInternalNeuralArborMeshData(): InternalNeuralArborMeshData {
  const tubeParts: Array<{
    positions: Float32Array;
    normals: Float32Array;
    uvs: Float32Array;
    domainIdx: number;
    hash: number;
  }> = [];
  const synPos: number[] = [];
  const synAcc: number[] = [];
  const synDom: number[] = [];
  const synPhase: number[] = [];

  // 7 primary spherical targets per hemisphere covering Frontal, Parietal, Temporal, Occipital & Hub
  const primaryDirs: readonly [number, number, number][] = [
    [0.44, 0.24, -0.84], // Prefrontal pole
    [0.72, 0.42, -0.52], // Dorsolateral frontal
    [0.64, 0.72, 0.04],  // Central motor/parietal crown
    [0.86, 0.14, 0.22],  // Lateral sylvian / temporal ridge
    [0.78, -0.34, -0.18], // Anterior-ventral temporal belly
    [0.62, 0.46, 0.62],  // Posterior parietal / precuneus
    [0.48, 0.08, 0.86],  // Occipital pole
  ];

  const scaleToInterior = (
    ux: number,
    uy: number,
    uz: number,
    sign: -1 | 1,
    radialFrac: number
  ): [number, number, number] => {
    const l = Math.max(1e-6, Math.hypot(ux, uy, uz));
    const surf = evalMacroHemispherePoint(
      (sign * Math.abs(ux)) / l,
      uy / l,
      uz / l,
      sign
    );
    const rootX = sign * 0.14;
    const rootY = 0.34;
    const rootZ = -0.02;
    return [
      rootX + (surf[0] - rootX) * radialFrac,
      rootY + (surf[1] - rootY) * radialFrac,
      rootZ + (surf[2] - rootZ) * radialFrac,
    ];
  };

  for (const sign of [-1, 1] as const) {
    const root: [number, number, number] = [sign * 0.14, 0.34, -0.02];

    for (let ti = 0; ti < primaryDirs.length; ti++) {
      const [dx, dy, dz] = primaryDirs[ti];
      const seed = (sign > 0 ? 100 : 200) + ti * 23;
      const wobbleY = (seededRandom(seed + 1) - 0.5) * 0.18;
      const wobbleZ = (seededRandom(seed + 2) - 0.5) * 0.18;

      const mid1 = scaleToInterior(dx * 0.88, dy + 0.12 + wobbleY, dz + wobbleZ * 0.5, sign, 0.38);
      const mid2 = scaleToInterior(dx, dy + wobbleY * 0.5, dz + wobbleZ, sign, 0.62);
      const tip = scaleToInterior(dx, dy, dz, sign, 0.76);
      const domIdx = DOMAIN_INDEX_LUT[classifyCorticalDomain3D(tip[0], tip[1], tip[2])];

      const primaryTube = buildPureTaperedTubeNonIndexed(
        [root, mid1, mid2, tip],
        18,
        5,
        0.025,
        0.0085
      );
      tubeParts.push({
        ...primaryTube,
        domainIdx: domIdx,
        hash: seededRandom(seed + 3),
      });

      synPos.push(mid2[0], mid2[1], mid2[2], tip[0], tip[1], tip[2]);
      synAcc.push(ti % 2, (ti + 1) % 2);
      synDom.push(domIdx, domIdx);
      synPhase.push(seededRandom(seed + 4), seededRandom(seed + 5));

      // Two organic sub-branches bifurcating from mid1 / mid2 inside the clear lobe
      for (let bi = 0; bi < 2; bi++) {
        const bSeed = seed + 40 + bi * 17;
        const branchStart = bi === 0 ? mid1 : mid2;
        const bx = dx + (seededRandom(bSeed + 1) - 0.35) * 0.42;
        const by = dy + (seededRandom(bSeed + 2) - 0.45) * 0.44;
        const bz = dz + (seededRandom(bSeed + 3) - 0.5) * 0.44;
        const bMid = scaleToInterior(bx, by, bz, sign, bi === 0 ? 0.56 : 0.68);
        const bTip = scaleToInterior(
          bx + (seededRandom(bSeed + 4) - 0.5) * 0.16,
          by + (seededRandom(bSeed + 5) - 0.5) * 0.16,
          bz + (seededRandom(bSeed + 6) - 0.5) * 0.16,
          sign,
          0.74
        );
        const bDom = DOMAIN_INDEX_LUT[classifyCorticalDomain3D(bTip[0], bTip[1], bTip[2])];
        const subTube = buildPureTaperedTubeNonIndexed(
          [branchStart, bMid, bTip],
          12,
          5,
          0.013,
          0.0055
        );
        tubeParts.push({
          ...subTube,
          domainIdx: bDom,
          hash: seededRandom(bSeed + 7),
        });

        synPos.push(bTip[0], bTip[1], bTip[2]);
        synAcc.push((ti + bi) % 2);
        synDom.push(bDom);
        synPhase.push(seededRandom(bSeed + 8));
      }
    }
  }

  let totalVerts = 0;
  for (const part of tubeParts) totalVerts += part.positions.length / 3;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const domainIndices = new Float32Array(totalVerts);
  const branchHashes = new Float32Array(totalVerts);

  let offset = 0;
  for (const part of tubeParts) {
    const cnt = part.positions.length / 3;
    positions.set(part.positions, offset * 3);
    normals.set(part.normals, offset * 3);
    uvs.set(part.uvs, offset * 2);
    domainIndices.fill(part.domainIdx, offset, offset + cnt);
    branchHashes.fill(part.hash, offset, offset + cnt);
    offset += cnt;
  }

  return {
    positions,
    normals,
    uvs,
    domainIndices,
    branchHashes,
    synapsePositions: new Float32Array(synPos),
    synapseAccents: new Float32Array(synAcc),
    synapseDomains: new Float32Array(synDom),
    synapsePhases: new Float32Array(synPhase),
  };
}
