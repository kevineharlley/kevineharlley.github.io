// ── Anatomical Cyber-Brain v2 Lithography, Split Interposers & Gyri Cloud ──
// Pure zero-dependency TypeScript geometry module shared 1:1 between:
//   1. Node asset slicing & synthesis (`scripts/generate-brain-layers.ts`)
//   2. R3F 3D ExtrudeGeometry + Volumetric Gyri Point-Cloud (`BrainSiliconStack.tsx`)
//
// Planar coordinate space: (sx, sy) ∈ [-BRAIN_HALF_EXTENT, +BRAIN_HALF_EXTENT]² = [-5, +5]²
//   • +sx = Right cerebral hemisphere, -sx = Left cerebral hemisphere
//   • +sy = Anterior (frontal pole, world -Z), -sy = Posterior (occipital/brainstem, world +Z)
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
  id: string;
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
  /** 1.0 at central diamond thalamus nexus -> 0.0 at outer cortical rim. */
  coreProximity: number;
  /** 0..1 phase along the folded gyral ridge for traveling pulse shimmer. */
  gyriPhase: number;
}

export const BRAIN_HALF_EXTENT = 5.0;
export const BRAIN_WORLD_SPAN = BRAIN_HALF_EXTENT * 2.0;

/** Open longitudinal medial fissure half-width (`0.39` total canyon width). */
export const FISSURE_X = 0.195;
/** Twin vertical medial trunk rail X-offset flanking the open fissure (`x = ±0.22`). */
export const MEDIAL_RAIL_X = 0.22;

const POLE_TOP_Y = 3.94;
const POLE_BOT_Y = -3.56;
const HALF_KERF = 0.072;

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
 * Features 10 sculpted rounded cortical gyri crowns separated by crisp sulcal indentations,
 * prominent Sylvian/Central/Pre-occipital clefts, and deep anterior/posterior polar notches.
 */
export function rightCorticalOuterX(sy: number): number {
  const midY = (POLE_TOP_Y + POLE_BOT_Y) * 0.5; // +0.19
  const halfSpan = (POLE_TOP_Y - POLE_BOT_Y) * 0.5; // 3.75
  const u = Math.max(-1, Math.min(1, (sy - midY) / halfSpan));

  // Rounded polar arch with deeper anterior & posterior interhemispheric polar clefts
  const polarArch = Math.pow(Math.max(0, 1 - u * u), 0.43);
  const polarCleft =
    1.0 -
    0.18 * Math.exp(-Math.pow((1 - Math.abs(u)) / 0.075, 2));

  // Anatomical cephalic width: broad temporal-parietal convexity, tapered frontal pole
  const macroWidth =
    3.58 *
    (1.0 -
      0.165 * u -
      0.075 * u * u +
      0.095 * Math.exp(-Math.pow((u + 0.12) / 0.34, 2)));

  // 10 rounded cortical gyri crowns (`-depth * |sin|^3.4` carves narrow inward sulci
  // between smooth convex gyral bulges so the outline never looks spiky!)
  const theta = Math.acos(Math.max(-1, Math.min(1, u))); // 0 at frontal pole -> PI at occipital pole
  const gyriScallops =
    -0.115 *
    Math.pow(Math.abs(Math.sin(theta * 10.0 + 0.28)), 3.4) *
    Math.sin(theta);

  // Deeper major anatomical sulcal indentations (Central, Sylvian/Lateral, Pre-occipital)
  const majorSulci =
    -0.145 * Math.exp(-Math.pow((u - 0.33) / 0.068, 2)) - // Central sulcus notch
    0.195 * Math.exp(-Math.pow((u - 0.02) / 0.082, 2)) - // Deep Sylvian lateral cleft
    0.155 * Math.exp(-Math.pow((u + 0.52) / 0.072, 2)) - // Pre-occipital notch
    0.085 * Math.exp(-Math.pow((u - 0.66) / 0.065, 2)); // Superior frontal sulcus

  const rawX = (macroWidth + gyriScallops + majorSulci) * polarCleft;
  return FISSURE_X + Math.max(0, (rawX - FISSURE_X) * polarArch);
}

// ── Internal Sulci & Rotated Diamond Thalamus Core (`hub-callosum`) ────────

const CORE_CENTER_Y = 0.04;
const CORE_RX = 0.86;
const CORE_RY = 0.9;

/** Medial clearance moat around the rotated 45° diamond Thalamus Nexus (sx > 0). */
export function hubClearanceX(sy: number): number {
  const moatRx = CORE_RX + 0.155; // ~1.015
  const moatRy = CORE_RY + 0.155; // ~1.055
  const dy = Math.abs(sy - CORE_CENTER_Y);
  if (dy >= moatRy) return FISSURE_X;
  const diamondX = moatRx * (1 - dy / moatRy);
  return Math.max(FISSURE_X, diamondX);
}

/** Central sulcus separating Frontal die from Parietal & Temporal dies. */
function centralSulcusY(sx: number): number {
  const t = Math.max(0, Math.min(1, (sx - 0.58) / 2.75));
  return 0.72 + 0.68 * t + 0.09 * Math.sin(t * Math.PI * 2.0);
}

/** Parieto-occipital sulcus separating Parietal & Temporal dies from Occipital die. */
function occipitalSulcusY(sx: number): number {
  const t = Math.max(0, Math.min(1, (sx - FISSURE_X) / 3.1));
  return -1.56 - 0.44 * t - 0.08 * Math.sin(t * Math.PI);
}

/** Sylvian / superior-temporal sulcus separating medial Parietal die from lateral Temporal die. */
function sylvianSulcusX(sy: number): number {
  return 1.92 + 0.17 * sy - 0.09 * sy * sy;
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

function filletPolygonCorners(pts: Point2D[], radius = 0.09, steps = 3): Point2D[] {
  const clean = dedupeClosePoints(pts, 0.03);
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
    const subSteps = 4;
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

// ── Build the 10 Beveled Cyber-Brain Silicon Dies ──────────────────────────

function findOuterIntersectionY(
  targetFn: (sx: number) => number,
  yMin: number,
  yMax: number
): number {
  let bestY = (yMin + yMax) * 0.5;
  let bestErr = Infinity;
  const steps = 260;
  for (let i = 0; i <= steps; i++) {
    const sy = yMin + ((yMax - yMin) * i) / steps;
    const sx = rightCorticalOuterX(sy);
    const err = Math.abs(sy - targetFn(sx));
    if (err < bestErr) {
      bestErr = err;
      bestY = sy;
    }
  }
  return bestY;
}

function buildRightFrontalRaw(): Point2D[] {
  const lowerCurve = (sx: number) => centralSulcusY(sx) + HALF_KERF;
  const yOuterStart = findOuterIntersectionY(lowerCurve, 0.8, 2.2);

  // Intersection of lowerCurve(sx) with hubClearanceX(sy)
  let xInner = 0.45;
  for (let k = 0; k < 16; k++) {
    xInner = hubClearanceX(lowerCurve(xInner));
  }
  const yInner = lowerCurve(xInner);
  const yDiamondTop = CORE_CENTER_Y + CORE_RY + 0.155; // where hubClearanceX returns to FISSURE_X

  const pts: Point2D[] = [];
  // 1. Scalloped outer frontal cortex from Central sulcus up to anterior polar cleft
  const outerSteps = 34;
  for (let i = 0; i <= outerSteps; i++) {
    const sy = yOuterStart + ((POLE_TOP_Y - 0.05 - yOuterStart) * i) / outerSteps;
    pts.push([rightCorticalOuterX(sy), sy]);
  }
  // Anterior polar medial shoulder into longitudinal fissure
  pts.push([FISSURE_X + 0.16, POLE_TOP_Y - 0.14]);
  pts.push([FISSURE_X, POLE_TOP_Y - 0.34]);

  // 2. Straight down open medial fissure wall to diamond moat tip
  const medialSteps = 9;
  for (let i = 1; i <= medialSteps; i++) {
    const sy = POLE_TOP_Y - 0.34 - ((POLE_TOP_Y - 0.34 - yDiamondTop) * i) / medialSteps;
    pts.push([FISSURE_X, sy]);
  }

  // 3. Diagonal diamond moat facet down to (xInner, yInner)
  pts.push([xInner, yInner]);

  // 4. Central sulcus outward to outer scalloped rim
  const xOuter = rightCorticalOuterX(yOuterStart);
  const sulcusSteps = 12;
  for (let i = 1; i < sulcusSteps; i++) {
    const sx = xInner + ((xOuter - xInner) * i) / sulcusSteps;
    pts.push([sx, lowerCurve(sx)]);
  }

  return filletPolygonCorners(pts, 0.085, 3);
}

function buildRightOccipitalRaw(): Point2D[] {
  const upperCurve = (sx: number) => occipitalSulcusY(sx) - HALF_KERF;
  const yOuterEnd = findOuterIntersectionY(upperCurve, -2.5, -1.3);

  const pts: Point2D[] = [];
  // Posterior polar cleft above transverse cerebellar fissure
  pts.push([FISSURE_X, POLE_BOT_Y + 0.24]);
  pts.push([FISSURE_X + 0.18, POLE_BOT_Y + 0.06]);

  const outerSteps = 26;
  for (let i = 1; i <= outerSteps; i++) {
    const sy = POLE_BOT_Y + 0.06 + ((yOuterEnd - (POLE_BOT_Y + 0.06)) * i) / outerSteps;
    pts.push([rightCorticalOuterX(sy), sy]);
  }

  const xOuter = rightCorticalOuterX(yOuterEnd);
  const sulcusSteps = 12;
  for (let i = 1; i <= sulcusSteps; i++) {
    const sx = xOuter - ((xOuter - FISSURE_X) * i) / sulcusSteps;
    pts.push([sx, upperCurve(sx)]);
  }

  const yMedialTop = upperCurve(FISSURE_X);
  const medialSteps = 7;
  for (let i = 1; i < medialSteps; i++) {
    const sy = yMedialTop - ((yMedialTop - (POLE_BOT_Y + 0.24)) * i) / medialSteps;
    pts.push([FISSURE_X, sy]);
  }

  return filletPolygonCorners(pts, 0.085, 3);
}

function buildRightParietalRaw(): Point2D[] {
  const topCurve = (sx: number) => centralSulcusY(sx) - HALF_KERF;
  const botCurve = (sx: number) => occipitalSulcusY(sx) + HALF_KERF;
  const rightCurve = (sy: number) => sylvianSulcusX(sy) - HALF_KERF;

  let yTopRight = 1.05;
  for (let k = 0; k < 14; k++) yTopRight = topCurve(rightCurve(yTopRight));

  let yBotRight = -1.75;
  for (let k = 0; k < 14; k++) yBotRight = botCurve(rightCurve(yBotRight));

  let xTopLeft = 0.52;
  for (let k = 0; k < 16; k++) xTopLeft = hubClearanceX(topCurve(xTopLeft));
  const yTopLeft = topCurve(xTopLeft);

  const yDiamondBot = CORE_CENTER_Y - (CORE_RY + 0.155);

  const pts: Point2D[] = [];
  // 1. Bottom parieto-occipital sulcus from medial fissure out to Sylvian junction
  const xBotRight = rightCurve(yBotRight);
  const botSteps = 10;
  for (let i = 0; i <= botSteps; i++) {
    const sx = FISSURE_X + ((xBotRight - FISSURE_X) * i) / botSteps;
    pts.push([sx, botCurve(sx)]);
  }

  // 2. Right Sylvian sulcus upward
  const sylvianSteps = 14;
  for (let i = 1; i <= sylvianSteps; i++) {
    const sy = yBotRight + ((yTopRight - yBotRight) * i) / sylvianSteps;
    pts.push([rightCurve(sy), sy]);
  }

  // 3. Top Central sulcus inward to diamond moat
  const xTopRight = rightCurve(yTopRight);
  const topSteps = 8;
  for (let i = 1; i <= topSteps; i++) {
    const sx = xTopRight - ((xTopRight - xTopLeft) * i) / topSteps;
    pts.push([sx, topCurve(sx)]);
  }

  // 4. Trace around the 45° rotated diamond Thalamus Core moat (top-right -> right tip -> bottom-right)
  if (yTopLeft > CORE_CENTER_Y) {
    pts.push([hubClearanceX(CORE_CENTER_Y), CORE_CENTER_Y]);
  }
  pts.push([FISSURE_X, yDiamondBot]);
  pts.push([FISSURE_X, (yDiamondBot + botCurve(FISSURE_X)) * 0.5]);

  return filletPolygonCorners(pts, 0.08, 3);
}

function buildRightTemporalRaw(): Point2D[] {
  const topCurve = (sx: number) => centralSulcusY(sx) - HALF_KERF;
  const botCurve = (sx: number) => occipitalSulcusY(sx) + HALF_KERF;
  const leftCurve = (sy: number) => sylvianSulcusX(sy) + HALF_KERF;

  let yTopLeft = 1.08;
  for (let k = 0; k < 14; k++) yTopLeft = topCurve(leftCurve(yTopLeft));

  let yBotLeft = -1.78;
  for (let k = 0; k < 14; k++) yBotLeft = botCurve(leftCurve(yBotLeft));

  const yTopOuter = findOuterIntersectionY(topCurve, 0.7, 2.0);
  const yBotOuter = findOuterIntersectionY(botCurve, -2.5, -1.3);

  const pts: Point2D[] = [];
  const xBotLeft = leftCurve(yBotLeft);
  const xBotOuter = rightCorticalOuterX(yBotOuter);
  const botSteps = 8;
  for (let i = 0; i <= botSteps; i++) {
    const sx = xBotLeft + ((xBotOuter - xBotLeft) * i) / botSteps;
    pts.push([sx, botCurve(sx)]);
  }

  // Scalloped lateral temporal cortex (dense sampling to preserve gyral scallops)
  const outerSteps = 32;
  for (let i = 1; i <= outerSteps; i++) {
    const sy = yBotOuter + ((yTopOuter - yBotOuter) * i) / outerSteps;
    pts.push([rightCorticalOuterX(sy), sy]);
  }

  const xTopOuter = rightCorticalOuterX(yTopOuter);
  const xTopLeft = leftCurve(yTopLeft);
  const topSteps = 8;
  for (let i = 1; i <= topSteps; i++) {
    const sx = xTopOuter - ((xTopOuter - xTopLeft) * i) / topSteps;
    pts.push([sx, topCurve(sx)]);
  }

  const sylvianSteps = 14;
  for (let i = 1; i < sylvianSteps; i++) {
    const sy = yTopLeft - ((yTopLeft - yBotLeft) * i) / sylvianSteps;
    pts.push([leftCurve(sy), sy]);
  }

  return filletPolygonCorners(pts, 0.08, 3);
}

function buildDiamondHubCallosumRaw(): Point2D[] {
  // Sculpted 45° rotated diamond-octagonal Thalamus / Callosum Radiant Core
  const cy = CORE_CENTER_Y;
  const tipChamfer = 0.11;
  const raw: Point2D[] = [
    [-tipChamfer, cy - CORE_RY],
    [tipChamfer, cy - CORE_RY],
    [CORE_RX, cy - tipChamfer],
    [CORE_RX, cy + tipChamfer],
    [tipChamfer, cy + CORE_RY],
    [-tipChamfer, cy + CORE_RY],
    [-CORE_RX, cy + tipChamfer],
    [-CORE_RX, cy - tipChamfer],
  ];
  return filletPolygonCorners(raw, 0.06, 3);
}

/**
 * 10th Beveled Silicon Die: Symmetric posterior-inferior Cerebellum + Brainstem Uplink
 * (`sy ∈ [-3.78, -4.68]`, `sx ∈ [-1.65, +1.65]`, `domainId: "occipital"`, `accent: "quaternary"`).
 */
function buildBrainstemUplinkRaw(): Point2D[] {
  const rightHalf: Point2D[] = [
    [0.0, -3.82], // Superior vermis medial notch
    [0.42, -3.78],
    [0.98, -3.79],
    [1.46, -3.86],
    [1.65, -3.98], // Lateral striated cerebellar wing apex
    [1.56, -4.13],
    [1.24, -4.24],
    [0.76, -4.29],
    [0.39, -4.32], // Cerebellar peduncle junction into brainstem trunk
    [0.33, -4.48],
    [0.27, -4.68], // Inferior spinal uplink terminal
  ];

  const full: Point2D[] = [];
  // Trace CCW: bottom-left -> bottom-right -> up right cerebellar wing -> top vermis -> down left wing
  full.push([-0.27, -4.68]);
  for (let i = rightHalf.length - 1; i >= 0; i--) {
    full.push(rightHalf[i]);
  }
  for (let i = 1; i < rightHalf.length - 1; i++) {
    full.push([-rightHalf[i][0], rightHalf[i][1]]);
  }

  return filletPolygonCorners(full, 0.075, 3);
}

// ── Split Left & Right Hemisphere Interposer Contours (|sx| >= 0.21) ───────

function buildRightSplitInterposerRaw(scale: number, outerPad: number, medialMinX: number): Point2D[] {
  const pts: Point2D[] = [];
  const yBot = (POLE_BOT_Y + 0.08) * scale;
  const yTop = (POLE_TOP_Y - 0.1) * scale;

  // 1. Medial edge ascending from posterior pole, stepping cleanly around the diamond Thalamus core!
  const medialSteps = 28;
  for (let i = medialSteps; i >= 0; i--) {
    const sy = yBot + ((yTop - yBot) * i) / medialSteps;
    // Wait: keep CCW order: start at bottom-medial -> outer scalloped sweep -> top-medial -> down medial wall!
    void sy;
  }

  pts.push([medialMinX, yBot + 0.14]);
  pts.push([medialMinX + 0.16, yBot]);

  // Outer scalloped hemisphere sweep (bottom -> top)
  const outerSteps = 44;
  for (let i = 1; i < outerSteps; i++) {
    const t = i / outerSteps;
    const syUnscaled = POLE_BOT_Y + 0.08 + (POLE_TOP_Y - 0.18 - POLE_BOT_Y) * t;
    const sx = Math.max(medialMinX + 0.15, (rightCorticalOuterX(syUnscaled) + outerPad) * scale);
    pts.push([sx, syUnscaled * scale]);
  }

  pts.push([medialMinX + 0.16, yTop]);
  pts.push([medialMinX, yTop - 0.16]);

  // Down the medial fissure wall (|sx| >= 0.21), skirting cleanly around the radiant diamond core!
  const downSteps = 26;
  for (let i = 1; i < downSteps; i++) {
    const sy = yTop - 0.16 - ((yTop - 0.16 - (yBot + 0.14)) * i) / downSteps;
    const diamondMoat = hubClearanceX(sy / scale) + 0.03;
    pts.push([Math.max(medialMinX, diamondMoat), sy]);
  }

  return filletPolygonCorners(pts, 0.09, 3);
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

// ── Instantiate Exported 10 Chiplets & 4 Split-Hemisphere Interposers ──────

function createChipletPair(
  baseName: BrainContourDomainId,
  rightRaw: Point2D[]
): [ChipletContourSpec, ChipletContourSpec] {
  const rightContour = buildClosedBezierContour(rightRaw, 0.19);
  const leftContour = mirrorContourX(rightContour);
  const rightCenter = polygonCentroid(rightContour.points);
  const meta = ACCENT_BY_DOMAIN[baseName];

  return [
    {
      id: `${baseName}-left`,
      domainId: baseName,
      domainIndex: meta.domainIndex,
      accent: meta.accent,
      accentIndex: meta.accentIndex,
      hemisphere: "left",
      centroid: [-rightCenter[0], rightCenter[1]],
      contour: leftContour,
    },
    {
      id: `${baseName}-right`,
      domainId: baseName,
      domainIndex: meta.domainIndex,
      accent: meta.accent,
      accentIndex: meta.accentIndex,
      hemisphere: "right",
      centroid: rightCenter,
      contour: rightContour,
    },
  ];
}

const [frontalLeft, frontalRight] = createChipletPair("frontal", buildRightFrontalRaw());
const [parietalLeft, parietalRight] = createChipletPair("parietal", buildRightParietalRaw());
const [temporalLeft, temporalRight] = createChipletPair("temporal", buildRightTemporalRaw());
const [occipitalLeft, occipitalRight] = createChipletPair("occipital", buildRightOccipitalRaw());

const hubContour = buildClosedBezierContour(buildDiamondHubCallosumRaw(), 0.14);
const hubChiplet: ChipletContourSpec = {
  id: "hub-callosum",
  domainId: "hub",
  domainIndex: ACCENT_BY_DOMAIN.hub.domainIndex,
  accent: ACCENT_BY_DOMAIN.hub.accent,
  accentIndex: ACCENT_BY_DOMAIN.hub.accentIndex,
  hemisphere: "center",
  centroid: polygonCentroid(hubContour.points),
  contour: hubContour,
};

const brainstemContour = buildClosedBezierContour(buildBrainstemUplinkRaw(), 0.18);
const brainstemChiplet: ChipletContourSpec = {
  id: "brainstem-uplink",
  domainId: "occipital",
  domainIndex: ACCENT_BY_DOMAIN.occipital.domainIndex,
  accent: "primary",
  accentIndex: 0,
  hemisphere: "center",
  centroid: polygonCentroid(brainstemContour.points),
  contour: brainstemContour,
};

export const CHIPLET_CONTOURS: readonly ChipletContourSpec[] = [
  frontalLeft,
  frontalRight,
  parietalLeft,
  parietalRight,
  temporalLeft,
  temporalRight,
  occipitalLeft,
  occipitalRight,
  hubChiplet,
  brainstemChiplet,
];

const interARightContour = buildClosedBezierContour(
  buildRightSplitInterposerRaw(1.0, 0.06, 0.215),
  0.2
);
const interALeftContour = mirrorContourX(interARightContour);

const interBRightContour = buildClosedBezierContour(
  buildRightSplitInterposerRaw(0.94, 0.01, 0.24),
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

// ── 45° Radial PCB Arteries & ~175 Artery-Vertex Pinpoint TSV Sparks ───────

function findOwningChiplet(sx: number, sy: number, minEdgeClearance = 0.09): ChipletContourSpec | null {
  for (const c of CHIPLET_CONTOURS) {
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
    minDist = 0.24
  ): TsvPadSpec | null => {
    const owner = findOwningChiplet(sx, sy, 0.085);
    if (!owner) return null;
    for (const existing of pads) {
      if (Math.hypot(existing.sx - sx, existing.sy - sy) < minDist) return null;
    }
    const spec: TsvPadSpec = {
      id: nextId++,
      sx: Number(sx.toFixed(4)),
      sy: Number(sy.toFixed(4)),
      x: Number(sx.toFixed(4)),
      z: Number((-sy).toFixed(4)),
      chipletId: owner.id,
      domainId: owner.domainId,
      domainIndex: owner.domainIndex,
      accent: owner.accent,
      accentIndex: owner.accentIndex,
      isCoreVertex,
    };
    pads.push(spec);
    return spec;
  };

  // 1. Central Diamond Thalamus Nexus crossbar vertices (~15 pinpoint sparks)
  const coreVertices: Point2D[] = [
    [0, CORE_CENTER_Y],
    [0, CORE_CENTER_Y + 0.56],
    [0, CORE_CENTER_Y - 0.56],
    [0.52, CORE_CENTER_Y],
    [-0.52, CORE_CENTER_Y],
    [0.32, CORE_CENTER_Y + 0.32],
    [-0.32, CORE_CENTER_Y + 0.32],
    [0.32, CORE_CENTER_Y - 0.32],
    [-0.32, CORE_CENTER_Y - 0.32],
    [0.64, CORE_CENTER_Y + 0.12],
    [-0.64, CORE_CENTER_Y + 0.12],
    [0.64, CORE_CENTER_Y - 0.12],
    [-0.64, CORE_CENTER_Y - 0.12],
  ];
  for (const [cx, cy] of coreVertices) {
    tryAddSpark(cx, cy, true, 0.18);
  }

  // 2. Twin Vertical Medial Trunk Rail Vertices (`sx = ±0.31` inside die borders, flanking fissure!)
  for (const sy of [1.32, 1.82, 2.34, 2.86, 3.32, -1.24, -1.82, -2.36, -2.92]) {
    tryAddSpark(0.31, sy, false, 0.24);
    tryAddSpark(-0.31, sy, false, 0.24);
  }

  // 3. 45° Octilinear Radial PCB Artery Trees fanning from Diamond Core into Cortical Gyri
  // Defined for right hemisphere, mirrored identically to left hemisphere!
  const rightArterySeeds: Array<{
    start: Point2D;
    waypoints: Point2D[];
    weight: "primary" | "capillary";
  }> = [
    // Anterior Frontal arteries (45° diagonal + vertical trunks)
    { start: [0.32, 1.24], waypoints: [[0.32, 1.72], [0.54, 1.94], [0.54, 2.48], [0.78, 2.72], [0.78, 3.34]], weight: "primary" },
    { start: [0.52, 1.08], waypoints: [[0.98, 1.54], [0.98, 2.12], [1.28, 2.42], [1.28, 2.98], [1.54, 3.24]], weight: "primary" },
    { start: [0.72, 0.92], waypoints: [[1.38, 1.58], [1.86, 1.58], [2.24, 1.96], [2.24, 2.44]], weight: "primary" },
    { start: [0.98, 1.54], waypoints: [[1.52, 2.08], [1.84, 2.08], [2.06, 2.66]], weight: "capillary" },
    { start: [1.38, 1.58], waypoints: [[1.76, 1.96], [2.46, 1.96], [2.74, 2.24]], weight: "capillary" },
    { start: [0.54, 2.48], waypoints: [[0.34, 2.68], [0.34, 3.44]], weight: "capillary" },

    // Lateral Parietal -> Temporal arteries (horizontal + 45° sweeps)
    { start: [0.96, 0.42], waypoints: [[1.42, 0.88], [1.86, 0.88], [2.28, 1.3], [2.82, 1.3]], weight: "primary" },
    { start: [1.08, 0.16], waypoints: [[1.56, 0.16], [1.84, 0.44], [2.36, 0.44], [2.74, 0.82], [3.16, 0.82]], weight: "primary" },
    { start: [1.1, -0.08], waypoints: [[1.62, -0.08], [1.88, -0.34], [2.42, -0.34], [2.84, -0.76], [3.24, -0.36]], weight: "primary" },
    { start: [0.94, -0.34], waypoints: [[1.44, -0.84], [1.82, -0.84], [2.26, -1.28], [2.78, -1.28]], weight: "primary" },
    { start: [1.56, 0.16], waypoints: [[2.18, 0.16], [2.64, 0.16], [3.14, 0.16]], weight: "capillary" },
    { start: [1.44, -0.84], waypoints: [[1.44, -1.32], [1.74, -1.62]], weight: "capillary" },
    { start: [2.26, -1.28], waypoints: [[2.58, -0.96], [3.04, -0.96]], weight: "capillary" },

    // Posterior Parietal -> Occipital arteries (descending 45° trunks)
    { start: [0.68, -0.66], waypoints: [[1.18, -1.16], [1.18, -1.72], [1.58, -2.12], [1.96, -2.5]], weight: "primary" },
    { start: [0.46, -0.88], waypoints: [[0.82, -1.24], [0.82, -1.94], [1.18, -2.3], [1.18, -2.84], [1.46, -3.12]], weight: "primary" },
    { start: [0.31, -1.16], waypoints: [[0.31, -1.76], [0.56, -2.01], [0.56, -2.64], [0.78, -2.86], [0.78, -3.22]], weight: "primary" },
    { start: [1.58, -2.12], waypoints: [[2.08, -2.12], [2.44, -2.48]], weight: "capillary" },
    { start: [0.82, -1.94], waypoints: [[0.82, -2.54], [0.42, -2.94]], weight: "capillary" },
  ];

  for (const seed of rightArterySeeds) {
    const rightChain: Point2D[] = [seed.start, ...seed.waypoints];
    const leftChain: Point2D[] = rightChain.map(([x, y]) => [-x, y]);

    const owner =
      findOwningChiplet(seed.waypoints[seed.waypoints.length - 1][0], seed.waypoints[seed.waypoints.length - 1][1], 0.02) ??
      parietalRight;

    arteries.push({
      points: rightChain,
      domainId: owner.domainId,
      accent: owner.accent,
      weight: seed.weight,
    });
    arteries.push({
      points: leftChain,
      domainId: owner.domainId,
      accent: owner.accent,
      weight: seed.weight,
    });

    // Place pinpoint sparks STRICTLY at artery bend vertices & terminals!
    for (let i = 0; i < rightChain.length; i++) {
      const [rx, ry] = rightChain[i];
      tryAddSpark(rx, ry, false, 0.135);
      tryAddSpark(-rx, ry, false, 0.135);
    }
  }

  // 4. Brainstem & Striated Cerebellum Uplink Column (`brainstem-uplink`)
  const brainstemArteries: Point2D[][] = [
    [[0.0, -3.94], [0.0, -4.56]],
    [[0.18, -3.92], [0.18, -4.54]],
    [[-0.18, -3.92], [-0.18, -4.54]],
    [[0.36, -3.9], [0.78, -3.94], [1.28, -4.02]],
    [[-0.36, -3.9], [-0.78, -3.94], [-1.28, -4.02]],
    [[0.34, -4.08], [0.74, -4.12], [1.14, -4.14]],
    [[-0.34, -4.08], [-0.74, -4.12], [-1.14, -4.14]],
  ];
  for (const chain of brainstemArteries) {
    arteries.push({
      points: chain,
      domainId: "occipital",
      accent: "primary",
      weight: "primary",
    });
    for (const [bx, by] of chain) {
      tryAddSpark(bx, by, false, 0.19);
    }
  }

  return { pads, arteries };
}

const ARTERY_NETWORK = generateArteriesAndPinpointSparks();
export const TSV_PADS: readonly TsvPadSpec[] = ARTERY_NETWORK.pads;
export const ARTERY_PATHS: readonly ArteryPathSpec[] = ARTERY_NETWORK.arteries;

// ── 1,800-Node Split-Hemisphere Volumetric Gyri Point-Cloud & Filaments ────

/** 3D sculpted cortical dome + folded gyral ridge elevation for Stratum 3. */
export function cloudCanopyDomeHeight(sx: number, sy: number): number {
  // Brainstem region (`sy < -3.65`)
  if (sy < -3.65) {
    const bw = Math.abs(sx) / 1.65;
    return Math.max(0.04, 0.24 * (1 - bw * bw));
  }

  const nx = sx / 3.55;
  const ny = (sy - 0.18) / 3.78;
  const r2 = nx * nx + ny * ny;
  const macroDome = Math.max(0, 1 - r2);
  // Crisp open interhemispheric valley over longitudinal fissure (except over diamond core!)
  const inCore = Math.max(0, 1 - (Math.abs(sx) / 0.95 + Math.abs(sy - CORE_CENTER_Y) / 0.98));
  const fissureCleft =
    inCore > 0.05
      ? 1.0 + inCore * 0.22
      : 1.0 - 0.65 * Math.exp(-Math.pow(sx / 0.28, 2));

  // Folded cortical gyri ridge undulation
  const gyriRidge =
    0.065 *
    Math.sin(Math.hypot(sx, sy - 0.1) * 4.8 - Math.atan2(sy, Math.abs(sx) + 0.2) * 3.0);

  return Math.max(0.02, (0.44 * Math.pow(macroDome, 0.72) + gyriRidge * macroDome) * fissureCleft);
}

function classifyDomainAt(sx: number, sy: number): {
  domainIndex: 0 | 1 | 2 | 3 | 4;
  accentIndex: 0 | 1 | 2 | 3 | 4;
} {
  if (Math.abs(sx) / (CORE_RX + 0.08) + Math.abs(sy - CORE_CENTER_Y) / (CORE_RY + 0.08) <= 1.0) {
    return { domainIndex: 4, accentIndex: 0 }; // hub -> primary (gold)
  }
  if (sy < -3.62) {
    return { domainIndex: 3, accentIndex: 0 }; // brainstem -> primary (gold)
  }
  const ax = Math.abs(sx);
  if (sy > centralSulcusY(ax)) {
    return { domainIndex: 0, accentIndex: 1 }; // frontal -> secondary (purple)
  }
  if (sy < occipitalSulcusY(ax)) {
    return { domainIndex: 3, accentIndex: 1 }; // occipital -> secondary (purple)
  }
  if (ax > sylvianSulcusX(sy)) {
    return { domainIndex: 2, accentIndex: 0 }; // temporal -> primary (gold)
  }
  return { domainIndex: 1, accentIndex: 2 }; // parietal -> tertiary (green)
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
    scaleMult = 1.0
  ): number => {
    const { domainIndex, accentIndex } = classifyDomainAt(sx, sy);
    const distFromCore = Math.hypot(sx / 3.45, (sy - CORE_CENTER_Y) / 3.75);
    const coreProximity = Math.max(0, Math.min(1, 1 - Math.pow(distFromCore, 0.82)));
    const wy = cloudCanopyDomeHeight(sx, sy) + yLift;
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

  // 1. 28 Bilaterally Paired Folded Cortical Gyri Ribbons (14 per hemisphere × 54 samples = 1,512 nodes!)
  // Strictly keeping |sx| >= 0.215 so the longitudinal medial fissure stays razor-sharp & open!
  const ribbonCount = 14;
  const samplesPerRibbon = 54;

  for (let r = 0; r < ribbonCount; r++) {
    const frac = (r + 0.5) / ribbonCount; // radial shell from inner medial gyri (0.04) to outer scalloped rim (0.96)
    const foldFreq = 4.0 + (r % 4) * 1.5;
    const foldAmp = 0.085 * (1 - frac * 0.35);

    for (const sign of [1, -1] as const) {
      let prevIdx = -1;
      for (let s = 0; s < samplesPerRibbon; s++) {
        const t = (s + 0.5) / samplesPerRibbon;
        const syBase = POLE_BOT_Y + 0.16 + (POLE_TOP_Y - 0.32 - POLE_BOT_Y) * t;
        const outerX = rightCorticalOuterX(syBase) - 0.08;
        const innerX = Math.max(0.225, hubClearanceX(syBase) + 0.04);
        if (outerX <= innerX + 0.05) {
          prevIdx = -1;
          continue;
        }

        const wave = Math.sin(t * Math.PI * foldFreq + r * 1.15) * foldAmp;
        const rawAbsX = innerX + (outerX - innerX) * frac + wave;
        const clampedAbsX = Math.max(innerX, Math.min(outerX, rawAbsX));
        const sx = sign * clampedAbsX;
        const sy = syBase + Math.cos(t * Math.PI * (foldFreq + 2) + r) * 0.045;

        // Multi-stratum volumetric thickness along gyral crest
        const yLift =
          0.03 +
          0.14 * Math.pow(Math.sin(t * Math.PI * foldFreq + r * 0.7) * 0.5 + 0.5, 1.5) +
          seededRandom(r * 131.7 + s * 19.3) * 0.05;

        const idx = pushNode(sx, sy, yLift, (t + r * 0.13) % 1, frac > 0.85 ? 1.12 : 0.94);
        if (prevIdx !== -1) {
          filamentIndices.push(prevIdx, idx);
        }
        prevIdx = idx;
      }
    }
  }

  // 2. Radiant Diamond Thalamus Core Volumetric Crown (~168 nodes)
  const coreRings = 6;
  for (let ring = 1; ring <= coreRings; ring++) {
    const rf = ring / coreRings;
    const count = 8 + ring * 4; // 12+16+20+24+28+32 = 132 + inner = ~160
    let firstIdx = -1;
    let prevIdx = -1;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      // Diamond L1 norm mapping so points conform to the 45° rotated diamond core!
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const l1 = Math.abs(cosA) + Math.abs(sinA);
      const sx = (cosA / l1) * CORE_RX * rf * 0.96;
      const sy = CORE_CENTER_Y + (sinA / l1) * CORE_RY * rf * 0.96;
      const yLift = 0.05 + (1 - rf) * 0.24 + seededRandom(ring * 53.1 + k * 11.7) * 0.04;
      const idx = pushNode(sx, sy, yLift, (k / count + ring * 0.17) % 1, 1.25 - rf * 0.2);
      if (firstIdx === -1) firstIdx = idx;
      if (prevIdx !== -1) filamentIndices.push(prevIdx, idx);
      prevIdx = idx;
    }
    if (prevIdx !== -1 && firstIdx !== -1) {
      filamentIndices.push(prevIdx, firstIdx);
    }
  }

  // 3. Striated Cerebellar Folia & Tapered Brainstem Trunk (~140 nodes -> total ~1,812 nodes!)
  for (let folia = 0; folia < 5; folia++) {
    const syBase = -3.84 - folia * 0.095;
    const span = 1.56 - folia * 0.15;
    for (const sign of [1, -1] as const) {
      let prevIdx = -1;
      const steps = 11;
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const sx = sign * (0.14 + t * (span - 0.14));
        const sy = syBase - Math.sin(t * Math.PI) * 0.06;
        const idx = pushNode(sx, sy, 0.03 + (1 - t) * 0.08, (t + folia * 0.2) % 1, 0.92);
        if (prevIdx !== -1) filamentIndices.push(prevIdx, idx);
        prevIdx = idx;
      }
    }
  }

  // Brainstem vertical spinal signal columns
  for (const colX of [-0.22, -0.08, 0.08, 0.22]) {
    let prevIdx = -1;
    for (let s = 0; s < 8; s++) {
      const t = s / 7;
      const sy = -3.86 - t * 0.78;
      const sx = colX * (1 - t * 0.18);
      const idx = pushNode(sx, sy, 0.04 + (1 - t) * 0.06, t, 1.05);
      if (prevIdx !== -1) filamentIndices.push(prevIdx, idx);
      prevIdx = idx;
    }
  }

  return { nodes, filamentIndices };
}

const VOLUMETRIC_GYRI_CLOUD = buildVolumetricGyriCloud();
export const GYRI_CLOUD_NODES: readonly GyriCloudNodeSpec[] = VOLUMETRIC_GYRI_CLOUD.nodes;
export const GYRI_FILAMENT_INDICES: readonly number[] = VOLUMETRIC_GYRI_CLOUD.filamentIndices;

// Backwards-compatible aliases if needed by tooling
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
