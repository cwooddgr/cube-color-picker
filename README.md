# cube-color-picker

A 3D cube color picker. The cube is rendered in isometric projection with three visible faces, each showing a 2D color gradient. Drag axis handles to resize the cube, click or drag on any face to pick a color.

Supports RGB, HSB, and OKLCH color modes.

![cube-color-picker screenshot](screenshot.png)

This repo contains two implementations:

- **Web** (TypeScript, this README) — at the repo root
- **iOS** (Swift / SwiftUI) — at [`CubeColorPicker/`](CubeColorPicker/) — see [`CubeColorPicker/README.md`](CubeColorPicker/README.md)

Both share the same interaction model, color math, and visual design.

## Install

```bash
npm install cube-color-picker
```

Or include via script tag:

```html
<script src="https://unpkg.com/cube-color-picker/dist/index.umd.js"></script>
```

## Usage

```js
import { createCubeColorPicker } from 'cube-color-picker';

const picker = createCubeColorPicker(document.getElementById('picker'), {
  initialColor: { r: 180, g: 100, b: 220 },
  mode: 'rgb',   // 'rgb', 'hsb', or 'oklch'
  size: 360,     // viewport size in px (default 300)
});

picker.on('change', (color) => {
  console.log(color.hex);    // '#b464dc'
  console.log(color.rgb);    // { r: 180, g: 100, b: 220 }
  console.log(color.hsb);    // { h: 276, s: 55, b: 86 }
  console.log(color.oklch);  // { l: 0.64, c: 0.19, h: 313 }
});
```

No CSS import needed — styles are injected automatically.

## API

### `createCubeColorPicker(container, options?)`

Creates a picker inside the given DOM element. Returns a `CubeColorPicker` instance.

**Options:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `initialColor` | `{ r, g, b }` | `{ r: 178, g: 102, b: 217 }` | Initial color (RGB 0-255) |
| `mode` | `'rgb' \| 'hsb' \| 'oklch'` | `'rgb'` | Color space mode |
| `size` | `number` | `300` | Viewport size in pixels |
| `controls` | `boolean` | `true` | Show hex input, channel values, and mode toggle |

**Instance methods:**

| Method | Description |
|--------|-------------|
| `getColor()` | Returns `{ rgb, hsb, oklch, hex }` |
| `setColor({ r, g, b })` | Sets the color programmatically |
| `setMode('rgb' \| 'hsb' \| 'oklch')` | Switches color mode (animates) |
| `on('change', callback)` | Listens for color changes |
| `off('change', callback)` | Removes a listener |
| `destroy()` | Removes the picker from the DOM |

## Color modes

- **RGB** — Red, Green, Blue. Every point in the cube is a valid sRGB color.
- **HSB** — Hue, Saturation, Brightness. Every point is valid.
- **OKLCH** — Lightness, Chroma, Hue. A perceptually uniform color space: equal steps in lightness look equally bright regardless of hue. Out-of-gamut colors are automatically clamped by reducing chroma while preserving lightness and hue.

## How it works

The cube represents a 3D color space. Each axis maps to a color channel.

- **Axis handles** (colored circles on each axis): drag to resize the cube, changing the visible range of that channel.
- **Face click/drag**: click anywhere on a face to place the color dot and select a color. Drag across faces seamlessly.
- **Color dot**: shows the selected color's position within the cube.
- **Shift+drag**: constrains the dot to one axis (determined by initial drag direction).
- **Option+drag**: locks the dot to the current face, clamping at edges instead of crossing to adjacent faces.

## License

MIT
