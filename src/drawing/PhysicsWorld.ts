import Matter from 'matter-js';
import decomp from 'poly-decomp';
import { simplify } from './simplify';
import type { Point, Shape, ShapeKind } from './types';

Matter.Common.setDecomp(decomp);

const GRAVITY = 1;
const RESTITUTION = 0.4;
const FRICTION = 0.05;
const WALL_THICKNESS = 200;
/** Freeform vertices fed to the engine (after re-simplification). */
const FREEFORM_TOLERANCE = 4;
const MAX_FREEFORM_VERTICES = 24;

export interface MatterBodyView {
  body: Matter.Body;
  kind: ShapeKind;
}

export class PhysicsWorld {
  private readonly engine: Matter.Engine;
  private readonly walls: Matter.Body[] = [];
  private readonly bodies: MatterBodyView[] = [];
  private width: number;
  private height: number;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.engine = Matter.Engine.create({ gravity: { x: 0, y: GRAVITY } });
    this.buildWalls();
  }

  private buildWalls(): void {
    const t = WALL_THICKNESS;
    const opts: Matter.IChamferableBodyDefinition = { isStatic: true };
    this.walls.push(
      // floor + side walls + ceiling (ceiling keeps fast throws inside)
      Matter.Bodies.rectangle(this.width / 2, this.height + t / 2, this.width * 3, t, opts),
      Matter.Bodies.rectangle(-t / 2, this.height / 2, t, this.height * 3, opts),
      Matter.Bodies.rectangle(this.width + t / 2, this.height / 2, t, this.height * 3, opts),
      Matter.Bodies.rectangle(this.width / 2, -t / 2 - this.height, this.width * 3, t, opts)
    );
    Matter.Composite.add(this.engine.world, this.walls);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    Matter.Composite.remove(this.engine.world, this.walls);
    this.walls.length = 0;
    this.buildWalls();
  }

  /** Creates a dynamic body from a committed (closed) shape. */
  addShape(shape: Shape): MatterBodyView | null {
    const body = this.createBody(shape);
    if (!body) return null;
    const view: MatterBodyView = { body, kind: shape.kind };
    this.bodies.push(view);
    Matter.Composite.add(this.engine.world, body);
    return view;
  }

  private createBody(shape: Shape): Matter.Body | null {
    const opts: Matter.IChamferableBodyDefinition = {
      restitution: RESTITUTION,
      friction: FRICTION,
    };

    if (shape.kind === 'circle') {
      const cx = shape.points.reduce((a, p) => a + p.x, 0) / shape.points.length;
      const cy = shape.points.reduce((a, p) => a + p.y, 0) / shape.points.length;
      const r =
        shape.points.reduce((a, p) => a + Math.hypot(p.x - cx, p.y - cy), 0) / shape.points.length;
      return Matter.Bodies.circle(cx, cy, r, opts);
    }

    if (shape.kind === 'rectangle' || shape.kind === 'triangle') {
      const body = Matter.Bodies.fromVertices(
        centroid(shape.points).x,
        centroid(shape.points).y,
        [shape.points],
        opts
      );
      return body ?? null;
    }

    // freeform: decompose a lightly simplified polygon into convex parts
    const points = limitVertices(simplify(shape.points, FREEFORM_TOLERANCE));
    if (points.length < 3) return null;
    const c = centroid(points);
    const body = Matter.Bodies.fromVertices(c.x, c.y, [points], opts);
    return body ?? null;
  }

  update(dtMs: number): void {
    Matter.Engine.update(this.engine, dtMs);
  }

  /** Current vertices of every dynamic body, for rendering. */
  views(): MatterBodyView[] {
    return this.bodies;
  }

  /** Returns the dynamic body under a screen point, if any. */
  queryAt(point: Point): MatterBodyView | null {
    const hit = Matter.Query.point(
      this.bodies.map((v) => v.body),
      point
    )[0];
    return hit ? (this.bodies.find((v) => v.body === hit) ?? null) : null;
  }

  /** Removes a body from the simulation (tap-to-pop). */
  remove(view: MatterBodyView): void {
    Matter.Composite.remove(this.engine.world, view.body, true);
    const idx = this.bodies.indexOf(view);
    if (idx !== -1) this.bodies.splice(idx, 1);
  }

  bodyCount(): number {
    return this.bodies.length;
  }
}

function centroid(pts: Point[]): Point {
  return {
    x: pts.reduce((a, p) => a + p.x, 0) / pts.length,
    y: pts.reduce((a, p) => a + p.y, 0) / pts.length,
  };
}

/** Keeps at most MAX_FREEFORM_VERTICES by merging the closest-to-chord points. */
function limitVertices(pts: Point[]): Point[] {
  let out = pts;
  let tolerance = FREEFORM_TOLERANCE;
  while (out.length > MAX_FREEFORM_VERTICES) {
    out = simplify(out, tolerance);
    tolerance *= 1.6;
  }
  return out;
}
