import { simplify } from './simplify';
import { smoothPath } from './smooth';
import type { Point, Shape } from './types';

const STROKE_COLOR = '#38bdf8';
const SNAPPED_COLOR = '#a3e635';
const SHAPE_FILL = 'rgba(56, 189, 248, 0.18)';
const SHAPE_STROKE = '#38bdf8';

/** Ignore strokes shorter than this many raw points (avoids accidental taps). */
const MIN_STROKE_POINTS = 8;
/** Ignore shapes with fewer simplified vertices than this. */
const MIN_SHAPE_VERTICES = 3;
/** Snap radius as a fraction of the smaller screen side (fingers are imprecise). */
const SNAP_RADIUS_RATIO = 0.15;
const MIN_SNAP_RADIUS = 28;
const MAX_SNAP_RADIUS = 90;

export class DrawingManager {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  private shapes: Shape[] = [];
  private stroke: Point[] = [];
  private drawing = false;
  private snapped = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;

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

    // usePending coalesced events keeps fast swipes smooth on mobile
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
    if (simplified.length >= MIN_SHAPE_VERTICES) {
      this.shapes.push({ points: simplified, closed: true });
    }
    this.stroke = [];
    this.snapped = false;
  }

  render(): void {
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Committed shapes
    for (const shape of this.shapes) {
      const path = smoothPath(shape.points, shape.closed);
      ctx.fillStyle = SHAPE_FILL;
      ctx.fill(path);
      ctx.strokeStyle = SHAPE_STROKE;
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
