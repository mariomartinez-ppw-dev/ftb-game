import type { Point } from './types';

/**
 * Builds a smooth Path2D from a polyline using Catmull-Rom → cubic Bézier
 * conversion. Closed polylines wrap around; open ones clamp the ends.
 *
 * Control offsets are clamped at sharp corners so the curve never overshoots
 * into a loop or "beak" (plain Catmull-Rom curls at angles sharper than ~60°).
 */
export function smoothPath(points: Point[], closed: boolean): Path2D {
  const path = new Path2D();
  const n = points.length;
  if (n < 2) return path;

  path.moveTo(points[0].x, points[0].y);

  const at = (i: number): Point => {
    if (closed) return points[(i + n) % n];
    return points[Math.max(0, Math.min(n - 1, i))];
  };

  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);

    const c1 = clampControl(p1, p0, p2, {
      x: p1.x + (p2.x - p0.x) / 6,
      y: p1.y + (p2.y - p0.y) / 6,
    });
    const c2 = clampControl(p2, p1, p3, {
      x: p2.x - (p3.x - p1.x) / 6,
      y: p2.y - (p3.y - p1.y) / 6,
    });

    path.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, p2.x, p2.y);
  }

  if (closed) path.closePath();
  return path;
}

/** Interior angle at `corner` in degrees (180 = straight). */
function interiorAngle(corner: Point, prev: Point, next: Point): number {
  const a1 = Math.atan2(prev.y - corner.y, prev.x - corner.x);
  const a2 = Math.atan2(next.y - corner.y, next.x - corner.x);
  let turn = Math.abs(a1 - a2);
  if (turn > Math.PI) turn = 2 * Math.PI - turn;
  return 180 - (turn * 180) / Math.PI;
}

/**
 * Pulls a Bézier control point toward its corner when the corner is sharp.
 * Below 120° the offset starts shrinking; very acute corners keep only 15%,
 * which keeps the line soft but kills the overshoot loop.
 */
function clampControl(corner: Point, prev: Point, next: Point, control: Point): Point {
  const alpha = interiorAngle(corner, prev, next);
  if (alpha >= 120) return control;
  const scale = Math.max(0.15, alpha / 120);
  return {
    x: corner.x + (control.x - corner.x) * scale,
    y: corner.y + (control.y - corner.y) * scale,
  };
}
