import { PhysicsWorld } from '../src/drawing/PhysicsWorld';
import type { Shape } from '../src/drawing/types';

const world = new PhysicsWorld(800, 600);

const rect: Shape = {
  kind: 'rectangle',
  closed: true,
  points: [
    { x: 200, y: 100 },
    { x: 400, y: 100 },
    { x: 400, y: 200 },
    { x: 200, y: 200 },
  ],
};

const circle: Shape = {
  kind: 'circle',
  closed: true,
  points: Array.from({ length: 32 }, (_, i) => ({
    x: 600 + 50 * Math.cos((i / 32) * Math.PI * 2),
    y: 150 + 50 * Math.sin((i / 32) * Math.PI * 2),
  })),
};

// concave freeform (L-shape): needs poly-decomp
const lshape: Shape = {
  kind: 'freeform',
  closed: true,
  points: [
    { x: 100, y: 300 },
    { x: 200, y: 300 },
    { x: 200, y: 380 },
    { x: 150, y: 380 },
    { x: 150, y: 450 },
    { x: 100, y: 450 },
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
