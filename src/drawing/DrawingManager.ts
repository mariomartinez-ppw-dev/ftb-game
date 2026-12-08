import { recognize, resampleClosed } from './recognize';
import { simplify } from './simplify';
import { smoothPath } from './smooth';
import type { Point, Shape } from './types';

const MORPH_DURATION = 250;

const STROKE_COLOR = '#38bdf8';
const SNAPPED_COLOR = '#a3e635';
const SHAPE_FILL = 'rgba(56, 189, 248, 0.18)';
const SHAPE_STROKE = '#38bdf8';
const MORPH_POINTS = 64;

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
  private readonly toast: HTMLDivElement;

  private shapes: Shape[] = [];
  private stroke: Point[] = [];
  private drawing = false;
  private snapped = false;
  private toastTimer = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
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
    if (recognition?.canonical) {
      const from = resampleClosed(simplified, MORPH_POINTS);
      const to = alignCanonical(resampleClosed(recognition.canonical, MORPH_POINTS), from);
      this.shapes.push({
        points: to,
        closed: true,
        kind: recognition.kind,
        morph: { from, to, start: performance.now(), duration: MORPH_DURATION },
      });
      this.showToast(KIND_LABELS[recognition.kind] ?? recognition.kind);
      navigator.vibrate?.([15, 40, 15]);
    } else {
      // Low confidence: keep the freeform stroke as drawn — no guessing
      this.shapes.push({ points: simplified, closed: true, kind: 'freeform' });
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

    for (const shape of this.shapes) {
      let points = shape.points;
      let strokeColor = SHAPE_STROKE;

      if (shape.morph) {
        const t = Math.min(1, (now - shape.morph.start) / shape.morph.duration);
        const eased = 1 - (1 - t) ** 3; // ease-out cubic
        points = shape.morph.from.map((p, i) => ({
          x: p.x + (shape.morph!.to[i].x - p.x) * eased,
          y: p.y + (shape.morph!.to[i].y - p.y) * eased,
        }));
        strokeColor = SNAPPED_COLOR;
        if (t >= 1) delete shape.morph;
      }

      const path = smoothPath(points, shape.closed);
      ctx.fillStyle = SHAPE_FILL;
      ctx.fill(path);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke(path);
    }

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
}
