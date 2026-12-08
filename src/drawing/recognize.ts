import { simplify as simplifyTolerance } from './simplify';
import type { Point, ShapeKind } from './types';

export interface Recognition {
  kind: ShapeKind;
  confidence: number;
  /** Perfect version of the recognized shape (for the morph target). */
  canonical?: Point[];
}

const RESAMPLE_N = 128;
const RECT_MIN_RATIO = 0.88;
const TRIANGLE_MIN_RATIO = 0.85;
const CIRCLE_MIN_IQ = 0.86;
const CIRCLE_MAX_RADIAL_CV = 0.15;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

function signedArea(pts: Point[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

function perimeter(pts: Point[]): number {
  let p = 0;
  for (let i = 0; i < pts.length; i++) {
    const q = pts[(i + 1) % pts.length];
    p += Math.hypot(q.x - pts[i].x, q.y - pts[i].y);
  }
  return p;
}

function bboxDiag(pts: Point[]): number {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return Math.hypot(maxX - minX, maxY - minY);
}

/** Resamples a closed polyline into `n` points, evenly spaced along its perimeter. */
export function resampleClosed(pts: Point[], n: number): Point[] {
  if (pts.length === 0) return [];
  const per = perimeter(pts);
  if (per === 0) return pts.slice(0, n);
  const step = per / n;
  const out: Point[] = [];
  let src = 0;
  let acc = 0;
  let prev = pts[0];
  out.push({ ...prev });
  while (out.length < n) {
    const next = pts[(src + 1) % pts.length];
    const seg = Math.hypot(next.x - prev.x, next.y - prev.y);
    if (seg === 0) {
      src = (src + 1) % pts.length;
      continue;
    }
    if (acc + seg >= step) {
      const t = (step - acc) / seg;
      const p = { x: prev.x + t * (next.x - prev.x), y: prev.y + t * (next.y - prev.y) };
      out.push(p);
      prev = p;
      acc = 0;
    } else {
      acc += seg;
      src = (src + 1) % pts.length;
      prev = pts[src];
    }
  }
  return out;
}

/** Andrew's monotone chain convex hull. */
function convexHull(pts: Point[]): Point[] {
  const sorted = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) return sorted;

  const cross = (o: Point, a: Point, b: Point): number =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: Point[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0)
      lower.pop();
    lower.push(p);
  }
  const upper: Point[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0)
      upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

/** Minimum-area enclosing rectangle of a convex hull (rotating edge scan). */
function minAreaRect(hull: Point[]): Point[] {
  let best: Point[] = [];
  let bestArea = Infinity;
  const n = hull.length;
  for (let i = 0; i < n; i++) {
    const e = hull[(i + 1) % n];
    const dx = e.x - hull[i].x;
    const dy = e.y - hull[i].y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (const p of hull) {
      const u = p.x * ux + p.y * uy;
      const v = -p.x * uy + p.y * ux;
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    const area = (maxU - minU) * (maxV - minV);
    if (area < bestArea) {
      bestArea = area;
      best = [
        { x: minU * ux - minV * uy, y: minU * uy + minV * ux },
        { x: maxU * ux - minV * uy, y: maxU * uy + minV * ux },
        { x: maxU * ux - maxV * uy, y: maxU * uy + maxV * ux },
        { x: minU * ux - maxV * uy, y: minU * uy + maxV * ux },
      ];
    }
  }
  return best;
}

/** Largest-area triangle formed by hull vertices (hulls are small; brute force is fine). */
function maxAreaTriangle(hull: Point[]): Point[] {
  let best: Point[] = [];
  let bestArea = 0;
  for (let i = 0; i < hull.length; i++) {
    for (let j = i + 1; j < hull.length; j++) {
      for (let k = j + 1; k < hull.length; k++) {
        const a = hull[i];
        const b = hull[j];
        const c = hull[k];
        const area = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y));
        if (area > bestArea) {
          bestArea = area;
          best = [a, b, c];
        }
      }
    }
  }
  return best;
}

function tryRectangle(poly: Point[], hull: Point[]): Recognition | null {
  const rect = minAreaRect(hull);
  let rectArea = 0;
  for (let i = 0; i < 4; i++) {
    const p = rect[i];
    const q = rect[(i + 1) % 4];
    rectArea += p.x * q.y - q.x * p.y;
  }
  rectArea = Math.abs(rectArea / 2);
  if (rectArea === 0) return null;

  // how much of the best-fit rectangle the stroke actually fills
  const ratio = Math.abs(signedArea(poly)) / rectArea;
  if (ratio < RECT_MIN_RATIO) return null;
  return {
    kind: 'rectangle',
    confidence: clamp01((ratio - RECT_MIN_RATIO) / (1 - RECT_MIN_RATIO)),
    canonical: rect,
  };
}

function tryTriangle(poly: Point[], hull: Point[]): Recognition | null {
  const tri = maxAreaTriangle(hull);
  if (tri.length < 3) return null;
  const [a, b, c] = tri;
  const triArea = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
  if (triArea === 0) return null;

  // A real triangle nearly fills its max inscribed triangle (~0.9). Rounder
  // shapes overshoot it (a circle reaches ~2.4), so an upper bound is what
  // separates triangles from circles and blobs.
  const ratio = Math.abs(signedArea(poly)) / triArea;
  if (ratio < TRIANGLE_MIN_RATIO || ratio > 1.1) return null;
  return {
    kind: 'triangle',
    confidence: clamp01((ratio - TRIANGLE_MIN_RATIO) / (1 - TRIANGLE_MIN_RATIO)),
    canonical: tri,
  };
}

function tryCircle(poly: Point[]): Recognition | null {
  const area = Math.abs(signedArea(poly));
  const per = perimeter(poly);
  if (per === 0 || area === 0) return null;

  // isoperimetric quotient: 1 for a perfect circle, ~0.78 for a square
  const iq = (4 * Math.PI * area) / (per * per);
  if (iq < CIRCLE_MIN_IQ) return null;

  let sx = 0;
  let sy = 0;
  for (const p of poly) {
    sx += p.x;
    sy += p.y;
  }
  const cx = sx / poly.length;
  const cy = sy / poly.length;
  const radii = poly.map((p) => Math.hypot(p.x - cx, p.y - cy));
  const rMean = radii.reduce((a, r) => a + r, 0) / radii.length;
  if (rMean === 0) return null;
  const rStd = Math.sqrt(radii.reduce((a, r) => a + (r - rMean) ** 2, 0) / radii.length);
  const cv = rStd / rMean;
  if (cv > CIRCLE_MAX_RADIAL_CV) return null;

  const canonical: Point[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    canonical.push({ x: cx + rMean * Math.cos(a), y: cy + rMean * Math.sin(a) });
  }
  return {
    kind: 'circle',
    confidence: clamp01((iq - CIRCLE_MIN_IQ) / (1 - CIRCLE_MIN_IQ)),
    canonical,
  };
}

/**
 * Recognizes a closed stroke. Returns null when nothing clears the
 * confidence thresholds — the caller keeps the freeform shape instead.
 */
export function recognize(pts: Point[]): Recognition | null {
  if (pts.length < 3) return null;

  // Normalize: uniform resampling removes density artifacts, adaptive RDP
  // tolerance removes finger jitter without eating real corners.
  const normalized = simplifyForRecognition(resampleClosed(pts, RESAMPLE_N));
  if (normalized.length < 3) return null;

  const hull = convexHull(normalized);
  const candidates = [
    tryRectangle(normalized, hull),
    tryTriangle(normalized, hull),
    tryCircle(normalized),
  ];
  let best: Recognition | null = null;
  for (const c of candidates) {
    if (c && (!best || c.confidence > best.confidence)) best = c;
  }
  return best;
}

function simplifyForRecognition(pts: Point[]): Point[] {
  const tolerance = Math.max(2, bboxDiag(pts) * 0.02);
  // Reuse the display simplifier at recognition scale
  return simplifyTolerance(pts, tolerance);
}
