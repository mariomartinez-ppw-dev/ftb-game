import './style.css';
import { DrawingManager } from './drawing/DrawingManager';
import { PhysicsWorld } from './drawing/PhysicsWorld';

const app = document.querySelector<HTMLDivElement>('#app')!;

const canvas = document.createElement('canvas');
canvas.id = 'game-canvas';
app.appendChild(canvas);

const physics = new PhysicsWorld(window.innerWidth, window.innerHeight);

let dpr = 1;

function resize(): void {
  dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  physics.resize(window.innerWidth, window.innerHeight);
}
resize();
window.addEventListener('resize', resize);

const drawing = new DrawingManager(canvas, physics);

let last = performance.now();

function frame(now: number): void {
  const dt = Math.min(32, now - last); // clamp: background tabs must not explode
  last = now;
  physics.update(dt);
  const ctx = canvas.getContext('2d')!;
  // Reset transform each frame so rendering works in CSS pixel space
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawing.render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
