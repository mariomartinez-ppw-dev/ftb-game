# ftb-game

Mobile-first web game built with Vite + TypeScript: draw shapes with your
finger, they get recognized, straighten out, and fall under physics.

## Stack

- **Vite 8** — dev server and bundler
- **TypeScript 5.9** — strict typing
- **ESLint** (flat config) + **Prettier** — code quality and formatting
- **HTML5 Canvas** — game rendering
- **Matter.js** + poly-decomp — 2D physics for drawn shapes
- **vite-plugin-pwa** — installable app with offline support

## Scripts

```bash
npm run dev              # dev server (add --host to test on your phone)
npm run build            # production build
npm run preview          # serve the production build
npm run lint             # ESLint
npm run format           # Prettier (write)
npm run format:check     # Prettier (check)
npm run test:recognize   # shape recognition test suite (synthetic strokes)
npm run test:physics     # headless physics verification (fall/rest/pop)
```

## Gameplay

1. **Draw** a closed stroke with your finger; a magnet snaps the ends together
   when you approach the starting point (visual feedback + haptics).
2. **Recognition**: clear rectangles, circles and triangles get straightened
   into their perfect version with a morph animation. Irregular strokes stay
   as drawn — no guessing.
3. **Gravity**: every closed shape becomes a rigid body and falls, stacks and
   collides with the others.
4. **Tap** a shape to pop it with a particle explosion.

## Try it on your phone

```bash
npm run dev -- --host
```

Open `http://<pc-ip>:5173` from your phone (same WiFi).

## Install as an app (PWA)

The project is an installable PWA (service worker + manifest). To try it:

```bash
npm run build
npm run preview -- --host
```

> **Note**: PWA installation requires HTTPS (or `localhost`). Over plain HTTP
> from a LAN IP the browser won't offer "Add to Home Screen" — fine for
> testing logic, but for a real install serve the build over HTTPS
> (GitHub Pages, Netlify, etc.).

Once served over HTTPS: open the URL in mobile Chrome → ⋮ menu →
**"Add to Home Screen"** → installs as a standalone app (no browser bar,
own icon, works offline).

## Structure

```
src/
├── main.ts                     # entry point: canvas, loop, wiring
├── drawing/
│   ├── DrawingManager.ts       # pointer input, magnet, morph, pop FX
│   ├── PhysicsWorld.ts         # Matter.js bodies, walls, hit-test, remove
│   ├── recognize.ts            # area-fit heuristics (rect/circle/triangle)
│   ├── simplify.ts             # Ramer-Douglas-Peucker
│   ├── smooth.ts               # Catmull-Rom → Bézier
│   └── types.ts                # Point, Shape, ShapeKind, Morph
└── style.css                   # global styles (mobile-first, touch-action: none)
```
