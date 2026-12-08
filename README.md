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

## Instalar como app (PWA)

El proyecto es una PWA instalable (service worker + manifest). Para probarla:

```bash
npm run build
npm run preview -- --host
```

> **Nota**: la instalación de PWA requiere HTTPS (o `localhost`). Desde la IP local
> por HTTP el navegador no ofrecerá "Añadir a pantalla de inicio"; sirve para
> probar la lógica, pero para instalar de verdad hay que servir la build por
> HTTPS (GitHub Pages, Netlify, etc.).

Una vez servida por HTTPS: abre la URL en Chrome del móvil → menú ⋮ →
**"Añadir a pantalla de inicio"** → se instala como app independiente
(sin barra del navegador, con icono propio y funciona offline).

## Estructura

```
src/
├── main.ts       # punto de entrada
├── style.css     # estilos globales (mobile-first, touch-action: none)
└── assets/
```
