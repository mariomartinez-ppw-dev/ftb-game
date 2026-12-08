import './style.css';

const app = document.querySelector<HTMLDivElement>('#app')!;

const canvas = document.createElement('canvas');
app.appendChild(canvas);

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
}
resize();
window.addEventListener('resize', resize);

app.append('Entorno listo — Vite + TypeScript. Canvas activo.');
