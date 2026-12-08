# ftb-game

Juego web optimizado para móvil, construido con Vite + TypeScript.

## Stack

- **Vite 8** — dev server y bundler
- **TypeScript 5.9** — tipado estricto
- **ESLint** (flat config) + **Prettier** — calidad y formato de código
- HTML5 Canvas — renderizado del juego

## Scripts

```bash
npm run dev      # servidor de desarrollo (ábrela en el móvil con --host)
npm run build    # build de producción
npm run preview  # sirve el build de producción
npm run lint     # ESLint
npm run format   # Prettier (escribe)
npm run format:check
```

## Para probar en el móvil

```bash
npm run dev -- --host
```

Y abre `http://<ip-del-pc>:5173` desde el móvil (misma red WiFi).

## Estructura

```
src/
├── main.ts       # punto de entrada
├── style.css     # estilos globales (mobile-first, touch-action: none)
└── assets/
```
