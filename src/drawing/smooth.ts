import type { Point } from './types';

/**
 * Builds a smooth Path2D from a polyline using Catmull-Rom → cubic Bézier
 * conversion. Closed polylines wrap around; open ones clamp the ends.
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

    path.bezierCurveTo(
      p1.x + (p2.x - p0.x) / 6,
      p1.y + (p2.y - p0.y) / 6,
      p2.x - (p3.x - p1.x) / 6,
      p2.y - (p3.y - p1.y) / 6,
      p2.x,
      p2.y
    );
  }

  if (closed) path.closePath();
  return path;
}
