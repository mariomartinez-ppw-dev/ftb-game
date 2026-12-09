import type { Point } from './types';

/**
 * Cleans up a raw stroke before closing it into a shape:
 * - drops consecutive points that are (almost) the same,
 * - drops the doubled-back tail when the stroke overshoots the start point
 *   and returns over itself (the classic magnet-closure fold).
 */
export function cleanClosure(stroke: Point[]): Point[] {
  if (stroke.length < 3) return [...stroke];

  // 1. remove consecutive near-duplicates
  const deduped: Point[] = [stroke[0]];
  for (let i = 1; i < stroke.length; i++) {
    const prev = deduped[deduped.length - 1];
    if (Math.hypot(stroke[i].x - prev.x, stroke[i].y - prev.y) > 1.5) {
      deduped.push(stroke[i]);
    }
  }

  // 2. trim a doubled-back tail: the stroke overlaps itself when late points
  //    nearly coincide with earlier ones (drew over the same line). Points
  //    adjacent to the start (a simple loop) never overlap within tolerance.
  const OVERLAP = 5; // px
  const firstHalf = Math.floor(deduped.length * 0.5);
  const minKeep = Math.max(8, Math.floor(deduped.length * 0.6));
  const overlapsEarlier = (p: Point): boolean => {
    for (let i = 0; i < firstHalf; i++) {
      if (Math.hypot(p.x - deduped[i].x, p.y - deduped[i].y) < OVERLAP) return true;
    }
    return false;
  };
  let trimmed = 0;
  const maxTrim = deduped.length - minKeep;
  while (trimmed < maxTrim && overlapsEarlier(deduped[deduped.length - 1])) {
    deduped.pop();
    trimmed++;
  }

  return deduped;
}
