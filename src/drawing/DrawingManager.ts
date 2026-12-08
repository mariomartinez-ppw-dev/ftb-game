import { recognize, resampleClosed } from './recognize';
import type { MatterBodyView } from './PhysicsWorld';
import { simplify } from './simplify';
import { smoothPath } from './smooth';
import type { Point, Shape } from './types';

const MORPH_DURATION = 250;
const MORPH_POINTS = 64;

const STROKE_COLOR = '#38bdf8';
const SNAPPED_COLOR = '#a3e635';
const SHAPE_FILL = 'rgba(56, 189, 248, 0.18)';
const SHAPE_STROKE = '#38bdf8';

/** Ignore strokes shorter than this many raw points (avoids accidental taps). */
const MIN_STROKE_POINTS = 8;
/** Snap radius as a fraction of the smaller screen side (fingers are imprecise). */
const SNAP_RADIUS_RATIO = 0.15;
const MIN_SNAP_RADIUS = 28;
const MAX_SNAP_RADIUS = 90;

const KIND_LABELS: Record<string, string> = {
  rectangle: 'Rectángulo',
  circle: 'Círculo',
  triangle: 'Triángulo',
};

/** A running recognition animation, following its physics body as it falls. */
interface MorphView {
  from: Point[];
  to: Point[];
  start: number;
  body: MatterBodyView;
  /** Body center at creation time, to compute the falling offset. */
  center0: Point;
}

function signedArea(pts: Point[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

/** Matches the canonical shape's winding and start point to the drawn stroke. */
function alignCanonical(canonical: Point[], stroke: Point[]): Point[] {
  const pts = [...canonical];
  if (signedArea(pts) * signedArea(stroke) < 0) pts.reverse();
  const start = stroke[0];
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const d = (pts[i].x - start.x) ** 2 + (pts[i].y - start.y) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return [...pts.slice(bestIdx), ...pts.slice(0, bestIdx)];
}

export class DrawingManager {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly physics: {
    addShape(shape: Shape): MatterBodyView | null;
    views(): MatterBodyView[];
  };
  private readonly toast: HTMLDivElement;

  private stroke: Point[] = [];
  private drawing = false;
  private snapped = false;
  private morphs: MorphView[] = [];
  private toastTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    physics: { addShape(shape: Shape): MatterBodyView | null; views(): MatterBodyView[] }
  ) {
    this.canvas = canvas;
    this.physics = physics;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;

    this.toast = document.createElement('div');
    this.toast.className = 'shape-toast';
    canvas.parentElement?.appendChild(this.toast);

    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointercancel', (e) => this.onUp(e));
  }

  private get snapRadius(): number {
    const side = Math.min(window.innerWidth, window.innerHeight);
    return Math.min(MAX_SNAP_RADIUS, Math.max(MIN_SNAP_RADIUS, side * SNAP_RADIUS_RATIO));
  }

  private pointFromEvent(e: PointerEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private onDown(e: PointerEvent): void {
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    this.drawing = true;
    this.snapped = false;
    this.stroke = [this.pointFromEvent(e)];
  }

  private onMove(e: PointerEvent): void {
    if (!this.drawing) return;
    e.preventDefault();

    // Coalesced events keep fast swipes smooth on mobile
    const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    if (events.length > 0) {
      for (const ce of events) this.stroke.push(this.pointFromEvent(ce));
    } else {
      this.stroke.push(this.pointFromEvent(e));
    }

    const start = this.stroke[0];
    const end = this.stroke[this.stroke.length - 1];
    const wasSnapped = this.snapped;
    this.snapped =
      this.stroke.length > MIN_STROKE_POINTS &&
      Math.hypot(end.x - start.x, end.y - start.y) < this.snapRadius;

    if (this.snapped && !wasSnapped) navigator.vibrate?.(15);
  }

  private onUp(e: PointerEvent): void {
    if (!this.drawing) return;
    e.preventDefault();
    this.drawing = false;

    const start = this.stroke[0];
    const end = this.stroke[this.stroke.length - 1];
    const canClose =
      this.stroke.length > MIN_STROKE_POINTS &&
      Math.hypot(end.x - start.x, end.y - start.y) < this.snapRadius;

    if (canClose) {
      this.commitClosed();
    } else {
      // Open strokes are discarded per agreed criterion
      this.stroke = [];
      this.snapped = false;
    }
  }

  private commitClosed(): void {
    const simplified = simplify(this.stroke, 2);
    if (simplified.length < 3) {
      this.stroke = [];
      this.snapped = false;
      return;
    }

    const recognition = recognize(simplified);
    const kind = recognition?.kind ?? 'freeform';
    const points = recognition?.canonical ?? simplified;

    const body = this.physics.addShape({ points, closed: true, kind });
    if (body) {
      const label = KIND_LABELS[kind];
      if (label && recognition?.canonical) {
        const from = resampleClosed(simplified, MORPH_POINTS);
        const to = alignCanonical(resampleClosed(recognition.canonical, MORPH_POINTS), from);
        this.morphs.push({
          from,
          to,
          start: performance.now(),
          body,
          center0: { ...body.body.position },
        });
        this.showToast(label);
        navigator.vibrate?.([15, 40, 15]);
      }
    }

    this.stroke = [];
    this.snapped = false;
  }

  private showToast(label: string): void {
    this.toast.textContent = label;
    this.toast.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('visible'), 1200);
  }

  render(now: number): void {
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Physics bodies (hidden while their recognition morph is running)
    const morphingBodies = new Set(this.morphs.map((m) => m.body.body.id));
    for (const view of this.physics.views()) {
      if (morphingBodies.has(view.body.id)) continue;
      this.drawBody(view);
    }

    // Recognition morphs, translated to follow the falling body
    this.morphs = this.morphs.filter((m) => {
      const t = Math.min(1, (now - m.start) / MORPH_DURATION);
      const eased = 1 - (1 - t) ** 3; // ease-out cubic
      const dx = m.body.body.position.x - m.center0.x;
      const dy = m.body.body.position.y - m.center0.y;
      const points = m.from.map((p, i) => ({
        x: p.x + (m.to[i].x - p.x) * eased + dx,
        y: p.y + (m.to[i].y - p.y) * eased + dy,
      }));
      const path = smoothPath(points, true);
      ctx.fillStyle = SHAPE_FILL;
      ctx.fill(path);
      ctx.strokeStyle = SNAPPED_COLOR;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke(path);
      return t < 1;
    });

    if (this.stroke.length === 0) return;

    // Live stroke
    ctx.strokeStyle = this.snapped ? SNAPPED_COLOR : STROKE_COLOR;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(this.stroke[0].x, this.stroke[0].y);
    for (let i = 1; i < this.stroke.length; i++) {
      ctx.lineTo(this.stroke[i].x, this.stroke[i].y);
    }
    ctx.stroke();

    // Start anchor + magnet field
    const start = this.stroke[0];
    ctx.strokeStyle = this.snapped ? SNAPPED_COLOR : 'rgba(229, 231, 235, 0.5)';
    ctx.lineWidth = this.snapped ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(start.x, start.y, 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(start.x, start.y, this.snapRadius, 0, Math.PI * 2);
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    if (this.snapped) {
      ctx.fillStyle = SNAPPED_COLOR;
      ctx.beginPath();
      ctx.arc(start.x, start.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBody(view: MatterBodyView): void {
    const { ctx } = this;
    ctx.fillStyle = SHAPE_FILL;
    ctx.strokeStyle = SHAPE_STROKE;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (view.kind === 'circle' && view.body.circleRadius) {
      ctx.beginPath();
      ctx.arc(view.body.position.x, view.body.position.y, view.body.circleRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return;
    }

    // compound bodies (decomposed freeforms): draw every convex part
    const parts = view.body.parts.length > 1 ? view.body.parts.slice(1) : view.body.parts;
    for (const part of parts) {
      const path = new Path2D();
      path.moveTo(part.vertices[0].x, part.vertices[0].y);
      for (let i = 1; i < part.vertices.length; i++) {
        path.lineTo(part.vertices[i].x, part.vertices[i].y);
      }
      path.closePath();
      ctx.fill(path);
      ctx.stroke(path);
    }
  }
}
