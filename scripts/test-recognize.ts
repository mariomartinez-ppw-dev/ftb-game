import { recognize } from '../src/drawing/recognize';
import { simplify } from '../src/drawing/simplify';
import type { Point } from '../src/drawing/types';

function jitter(p: Point, amp: number, seed: number): Point {
  return {
    x: p.x + Math.sin(seed * 12.9898) * amp,
    y: p.y + Math.cos(seed * 78.233) * amp,
  };
}

// Hand-drawn-ish rectangle: 4 corners with noisy intermediate points
function noisyRect(): Point[] {
  const pts: Point[] = [];
  const corners = [
    { x: 100, y: 100 },
    { x: 300, y: 110 },
    { x: 295, y: 250 },
    { x: 105, y: 245 },
  ];
  let s = 0;
  for (let c = 0; c < 4; c++) {
    const a = corners[c];
    const b = corners[(c + 1) % 4];
    for (let t = 0; t <= 10; t++) {
      s++;
      pts.push(jitter({ x: a.x + ((b.x - a.x) * t) / 10, y: a.y + ((b.y - a.y) * t) / 10 }, 3, s));
    }
  }
  return pts;
}

function noisyCircle(): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r = 80 * (1 + Math.sin(i * 7.3) * 0.03);
    pts.push({ x: 200 + r * Math.cos(a), y: 200 + r * Math.sin(a) });
  }
  return pts;
}

function noisyTriangle(): Point[] {
  const pts: Point[] = [];
  const corners = [
    { x: 200, y: 80 },
    { x: 320, y: 280 },
    { x: 80, y: 270 },
  ];
  let s = 10;
  for (let c = 0; c < 3; c++) {
    const a = corners[c];
    const b = corners[(c + 1) % 3];
    for (let t = 0; t <= 10; t++) {
      s++;
      pts.push(jitter({ x: a.x + ((b.x - a.x) * t) / 10, y: a.y + ((b.y - a.y) * t) / 10 }, 3, s));
    }
  }
  return pts;
}

// Irregular blob: should NOT be recognized
function blob(): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= 80; i++) {
    const a = (i / 80) * Math.PI * 2;
    const r = 100 + Math.sin(a * 2.5) * 45 + Math.cos(a * 5) * 20;
    pts.push({ x: 200 + r * Math.cos(a), y: 200 + r * Math.sin(a) });
  }
  return pts;
}

for (const [name, pts] of [
  ['rect', noisyRect()],
  ['circle', noisyCircle()],
  ['triangle', noisyTriangle()],
  ['blob', blob()],
] as const) {
  const r = recognize(simplify(pts, 2));
  console.log(
    `${name.padEnd(9)} → ${r ? `${r.kind} (conf ${r.confidence.toFixed(2)})` : 'null → freeform'}`
  );
}

// --- edge cases ---
function rotatedRect(): Point[] {
  const pts: Point[] = [];
  const ang = Math.PI / 6;
  const corners = [
    { x: -100, y: -60 },
    { x: 100, y: -60 },
    { x: 100, y: 60 },
    { x: -100, y: 60 },
  ].map((p) => ({
    x: 200 + p.x * Math.cos(ang) - p.y * Math.sin(ang),
    y: 200 + p.x * Math.sin(ang) + p.y * Math.cos(ang),
  }));
  let s = 20;
  for (let c = 0; c < 4; c++) {
    const a = corners[c];
    const b = corners[(c + 1) % 4];
    for (let t = 0; t <= 10; t++) {
      s++;
      pts.push(jitter({ x: a.x + ((b.x - a.x) * t) / 10, y: a.y + ((b.y - a.y) * t) / 10 }, 3, s));
    }
  }
  return pts;
}

function roundedRect(): Point[] {
  const pts: Point[] = [];
  const corners = [
    { x: 100, y: 100 },
    { x: 300, y: 110 },
    { x: 295, y: 250 },
    { x: 105, y: 245 },
  ];
  let s = 40;
  for (let c = 0; c < 4; c++) {
    const a = corners[c];
    const b = corners[(c + 1) % 4];
    for (let t = 0; t <= 10; t++) {
      s++;
      // arc-like rounding at corners: ease in/out
      const te = t / 10 < 0.5 ? 2 * (t / 10) ** 2 : 1 - 2 * (1 - t / 10) ** 2;
      pts.push(
        jitter({ x: a.x + ((b.x - a.x) * te) / 1, y: a.y + ((b.y - a.y) * te) / 1 }, 2.5, s)
      );
    }
  }
  return pts;
}

function ellipse(): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    pts.push({ x: 200 + 120 * Math.cos(a), y: 200 + 60 * Math.sin(a) });
  }
  return pts;
}

function star(): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= 100; i++) {
    const a = (i / 100) * Math.PI * 2 - Math.PI / 2;
    const r = i % 10 < 5 ? 100 : 45;
    const t = (i % 10) / 5;
    const nextR = (i + 1) % 10 < 5 ? 100 : 45;
    pts.push({
      x: 200 + (r + (nextR - r) * (t % 1)) * Math.cos(a),
      y: 200 + (r + (nextR - r) * (t % 1)) * Math.sin(a),
    });
  }
  return pts;
}

console.log('--- edge cases ---');
for (const [name, pts] of [
  ['rotRect', rotatedRect()],
  ['roundRect', roundedRect()],
  ['ellipse', ellipse()],
  ['star', star()],
] as const) {
  const r = recognize(simplify(pts, 2));
  console.log(
    `${name.padEnd(9)} → ${r ? `${r.kind} (conf ${r.confidence.toFixed(2)})` : 'null → freeform'}`
  );
}
