import { cleanClosure } from '../src/drawing/close';
import { simplify } from '../src/drawing/simplify';
import type { Point } from '../src/drawing/types';

// --- closure fold cleanup ---
// stroke that overshoots the start, loops back over itself
const stroke: Point[] = [];
for (let i = 0; i <= 40; i++) {
  const t = i / 40;
  stroke.push({ x: 100 + 200 * t, y: 100 }); // top edge, passes the corner
}
// comes back near start and doubles over:
for (let i = 40; i >= 0; i--) {
  const t = i / 40;
  stroke.push({ x: 100 + 200 * t, y: 104 }); // return pass slightly below
}
stroke.push({ x: 100, y: 100 }); // magnet snaps near start

const cleaned = cleanClosure(stroke);
const simplified = simplify(cleaned, 2);
console.log(
  'stroke points:',
  stroke.length,
  '→ cleaned:',
  cleaned.length,
  '→ simplified:',
  simplified.length
);
console.log(
  'tail trimmed (no doubled pass):',
  simplified.length < stroke.length / 2 ? 'YES' : 'NO'
);
const ys = simplified.map((p) => Math.round(p.y));
console.log(
  'distinct y-levels:',
  [...new Set(ys)].join(','),
  '(expect single level ~100-104, no zigzag)'
);

// simple stroke, no overshoot → unchanged length (no over-trimming)
const simple: Point[] = [];
for (let i = 0; i < 36; i++) {
  const a = (i / 36) * Math.PI * 2;
  simple.push({ x: 200 + 80 * Math.cos(a), y: 200 + 80 * Math.sin(a) });
}
const cleanedSimple = cleanClosure(simple);
console.log(
  'simple loop untouched:',
  Math.abs(cleanedSimple.length - simple.length) <= 1 ? 'YES' : 'NO'
);
