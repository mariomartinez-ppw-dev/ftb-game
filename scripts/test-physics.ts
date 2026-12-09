import { PhysicsWorld } from '../src/drawing/PhysicsWorld';
import type { Shape } from '../src/drawing/types';

const world = new PhysicsWorld(800, 600);

const rect: Shape = {
  kind: 'rectangle',
  closed: true,
  points: [
    { x: 300, y: 100 },
    { x: 500, y: 100 },
    { x: 500, y: 200 },
    { x: 300, y: 200 },
  ],
};

const circle: Shape = {
  kind: 'circle',
  closed: true,
  points: Array.from({ length: 32 }, (_, i) => ({
    x: 650 + 50 * Math.cos((i / 32) * Math.PI * 2),
    y: 150 + 50 * Math.sin((i / 32) * Math.PI * 2),
  })),
};

// concave freeform (L-shape): needs poly-decomp
const lshape: Shape = {
  kind: 'freeform',
  closed: true,
  points: [
    { x: 20, y: 300 },
    { x: 110, y: 300 },
    { x: 110, y: 380 },
    { x: 65, y: 380 },
    { x: 65, y: 450 },
    { x: 20, y: 450 },
  ],
};

const r1 = world.addShape(rect);
const r2 = world.addShape(circle);
const r3 = world.addShape(lshape);
console.log('bodies created:', world.bodyCount(), '(expect 3)');

const y0 = [r1!.body.position.y, r2!.body.position.y, r3!.body.position.y];

for (let i = 0; i < 120; i++) world.update(1000 / 60);

const after = world.views().map((v) => v.body.position.y);
console.log('y before:', y0.map((y) => y.toFixed(0)).join(', '));
console.log('y after :', after.map((y) => y.toFixed(0)).join(', '));
console.log('all fell:', after.every((y, i) => y > y0[i] + 50) ? 'YES' : 'NO');
console.log('resting above floor (y < 600):', after.every((y) => y < 600) ? 'YES' : 'NO');

// --- tap-to-pop ---
const q0 = world.queryAt({ x: r1!.body.position.x, y: r1!.body.position.y });
console.log('tap on rect body found:', q0 ? 'YES' : 'NO');
console.log(
  'tap on empty space:',
  world.queryAt({ x: 5, y: 5 }) === null ? 'null (ok)' : 'NOT null (bad)'
);
world.remove(q0!);
console.log('after remove, bodyCount:', world.bodyCount(), '(expect 2)');
console.log(
  'removed body gone from query:',
  world.queryAt({ x: 400, y: 550 }) === null ? 'YES' : 'NO'
);

// --- merge on contact ---
const mworld = new PhysicsWorld(800, 600);
const baseRect: Shape = {
  kind: 'rectangle',
  closed: true,
  points: [
    { x: 300, y: 560 },
    { x: 500, y: 560 },
    { x: 500, y: 590 },
    { x: 300, y: 590 },
  ],
};
const fallingCircle: Shape = {
  kind: 'circle',
  closed: true,
  points: Array.from({ length: 32 }, (_, i) => ({
    x: 400 + 40 * Math.cos((i / 32) * Math.PI * 2),
    y: 300 + 40 * Math.sin((i / 32) * Math.PI * 2),
  })),
};
mworld.addShape(baseRect);
mworld.addShape(fallingCircle);
console.log('--- merge test ---');
console.log('bodies before contact:', mworld.bodyCount(), '(expect 2)');
for (let i = 0; i < 180; i++) mworld.update(1000 / 60);
console.log('bodies after contact:', mworld.bodyCount(), '(expect 1 if merged)');
const merged = mworld.views()[0];
console.log('merged kind:', merged?.kind);
console.log(
  'compound has both geometries (parts > 1):',
  merged && merged.body.parts.length > 1 ? 'YES' : 'NO'
);
