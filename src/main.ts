import './style.css';
import { DrawingManager } from './drawing/DrawingManager';

const app = document.querySelector<HTMLDivElement>('#app')!;

const canvas = document.createElement('canvas');
canvas.id = 'game-canvas';
app.appendChild(canvas);

let dpr = 1;

function resize(): void {
  dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
}
resize();
window.addEventListener('resize', resize);

const drawing = new DrawingManager(canvas);

function frame(now: number): void {
  const ctx = canvas.getContext('2d')!;
  // Reset transform each frame so the manager works in CSS pixel space
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawing.render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
