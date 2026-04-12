# 3D Cube Color Picker — Product Specification

## Overview

A color picker control that renders a solid 3D rectangular prism in an isometric projection, oriented so three faces are equally visible. The user resizes the cube by dragging axis handles (one per axis), and selects colors by clicking or dragging on any of the three visible faces. The three visible faces display 2D color gradients that update in real time.

Supports three color space modes: RGB, HSB, and OKLCH.

## Core Concept

### The Cube

The prism is displayed in a true isometric projection (camera rotated ~35.26° from horizontal, 45° around vertical), giving equal visual weight to all three visible faces. The **far vertex** (diagonally opposite the viewer) is fixed at the **origin** of the color space (0, 0, 0). The **near vertex** (closest to the viewer) sits at the intersection of the three visible faces.

The three edges emanating from the far vertex toward the viewer define the three color axes. The cube's extent along each axis is controlled by its corresponding axis handle.

```
        (0,0,0) ─── far vertex (origin, fixed)
       / |    \
      /  |     \
     /   |      \
    ◇────┼───────◇    ← axis handles (one per axis)
    |    |       |
    |    ◇───────◇
    |   /        |
    |  /         |
    | /          |
    ●            ← near vertex (color dot indicator)
```

### Separated State Model

The cube has two independent pieces of state:

- **Cube extent** (`cubeExtent`): the size of the cube along each axis (0–1 per axis), controlled exclusively by axis handles. Determines the visible range of each color channel and the face gradient ranges.
- **Selected color** (`dotValues`): the currently selected color (0–1 per axis, each ≤ the corresponding extent), controlled by clicking/dragging on faces. Shown as a color dot on the face surface.

This separation means resizing the cube does not change the selected color (though the color is clamped if it falls outside the new extent), and clicking on a face does not resize the cube.

### Axis-to-Channel Mapping

Three modes, toggled by a setting:

| Mode | Axis 1 (right-down edge) | Axis 2 (left-down edge) | Axis 3 (vertical edge) |
|------|--------------------------|-------------------------|------------------------|
| **RGB** | Red (0–255) | Green (0–255) | Blue (0–255) |
| **HSB** | Hue (0–359°) | Saturation (0–100%) | Brightness (0–100%) |
| **OKLCH** | Lightness (0–100%) | Chroma (0–40) | Hue (0–359°) |

### The Faces

Each visible face is a 2D plane defined by two of the three axes. The face displays the **2D color gradient** for those two channels, with the third channel fixed at the cube's current extent on that axis.

For example, in RGB mode with cube extent (1, 1, 1):
- **Top face** (Blue fixed): shows the R×G gradient at B=255
- **Right face** (Red fixed): shows the G×B gradient at R=255
- **Left face** (Green fixed): shows the R×B gradient at G=255

Each face extends from 0 to the cube extent on each of its two axes. The faces update in real time as axis handles are dragged.

No edge lines are drawn between adjacent faces — the color gradients provide sufficient visual structure.

### Axis Labels

Channel labels (R/G/B, H/S/B, or L/C/H) are displayed at the back vertices — the endpoints of the axis lines — away from the interaction area.

### Axis Handles

Three separate draggable handles, one per axis, positioned at the cube's current extent along each axis (vertices 1, 2, 3 — the axis endpoints of the cube). Each handle:

- Is constrained to move only along its own axis
- Has a colored fill matching its channel identity (red/green/blue for RGB; lightness-gray/chroma-orange/hue-purple for OKLCH)
- Has a white ring for visibility against any background
- Has a generous hit area (≥44px diameter) for touch
- Shows a glow ring on hover/drag

Dragging a handle resizes the cube along that axis, updating the face gradients. The selected color (dot) is clamped to stay within the new extent.

### Color Dot

A small circle placed on one of the three visible faces, showing the currently selected color. The dot:

- Is positioned at the 3D coordinates of the selected color, projected to 2D
- Has a white ring with a colored fill matching the selected color
- Moves when the user clicks or drags on any face
- Can be dragged seamlessly across adjacent faces — when the cursor crosses a face boundary, the drag transitions to the neighboring face

### Face Click/Drag

Clicking or dragging on a face places the color dot and updates the selected color:

- The two varying axes of the face are set from the click position (as a fraction of the face's current extent)
- The fixed axis is set to the cube extent on that axis
- The cube does NOT resize
- During drag, if the cursor leaves the current face and enters an adjacent face, the drag seamlessly transitions to that face

## Color Space Details

### RGB Mode
- All three channels range 0–255
- Each face gradient is a bilinear interpolation of two channels
- Every point in the cube is a valid sRGB color
- Axis lines and handles colored red, green, blue

### HSB Mode
- Hue: 0–359° (avoids duplicating red at both ends of the axis), Saturation: 0–100%, Brightness: 0–100%
- Every point in the cube is a valid sRGB color
- Axis lines and handles colored red, green, blue

### OKLCH Mode
- Lightness: 0–1 (displayed as 0–100%), Chroma: 0–0.4 (displayed as 0–40), Hue: 0–359°
- **Not every point in the cube is a valid sRGB color.** High-chroma values at extreme lightness fall outside the sRGB gamut.
- **Gamut clamping**: out-of-gamut colors are automatically clamped by reducing chroma while preserving lightness and hue (binary search). This means faces naturally show where the gamut thins out — colors fade toward gray near the extremes.
- Axis lines and handles colored gray (L), orange (C), purple (H)
- Perceptually uniform: equal steps in lightness look equally bright regardless of hue, making OKLCH ideal for palette generation and accessibility work

### Mode Switching
- A segmented control allows switching between RGB, HSB, and OKLCH
- The current color is preserved (converted between color spaces)
- The cube **animates** the transition (~300ms ease-out cubic)

## UI Components

### Primary: The 3D Cube Viewport
- Canvas-rendered cube with three visible face gradients
- Supports mouse/touch interaction for axis handle dragging and face clicking
- Default viewport size: 300px (configurable)

### Color Output Display (optional, `controls: true`)
- **Color swatch**: filled with the selected color
- **Hex value**: displayed as `#RRGGBB`, editable
- **Channel values**: per-channel numeric inputs (R/G/B, H/S/B, or L/C/H)
- **Copy button**: copies hex to clipboard
- **Mode toggle**: segmented control for RGB / HSB / OKLCH

When `controls: false`, only the cube viewport is rendered — useful for embedding in custom UIs.

### Layout
- The cube viewport is the dominant element
- Controls are below the cube
- Minimum width: ~300px

## Interaction Details

### Axis Handle Dragging
1. User presses on one of the three axis handles
2. As the pointer moves, the delta is projected onto that axis's screen-space direction
3. The cube extent along that axis is updated, clamped to [0, 1]
4. The selected color is clamped to stay within the new extent (if the dragged axis is the fixed axis of the dot's face, the dot tracks it; otherwise, the dot is clamped)
5. Face gradients redraw in real time

### Face Click/Drag
1. User clicks on a visible face
2. The click position is computed as (s, t) fractions within the face
3. The selected color's two varying axes are set to s × extent and t × extent
4. The fixed axis is set to the cube extent
5. The color dot appears at the clicked position
6. During drag, if the cursor moves to an adjacent face, the drag transitions seamlessly

### Modifier Keys (during face drag)
- **Shift**: constrains the color dot to one axis. The lock direction is determined by the initial drag direction (whichever of the face's two axes the user moves toward first). Useful for adjusting a single channel while holding the other constant.
- **Option (Alt)**: locks the drag to the current face. The dot clamps to the face edges instead of crossing to an adjacent face. Useful for selecting colors at the very edge of a face.
- **Shift + Option**: combines both — axis-locked dragging constrained to the current face.

### Direct Value Entry
1. User edits the hex display or a channel value field
2. On valid input, the selected color updates and the cube extent expands if needed
3. On invalid input, the field reverts

### Keyboard Support
- Arrow keys nudge the selected color along axes
- Shift+Arrow for larger increments

## Degenerate States

When one or more cube extent values are 0:

| Axes at zero | Shape | Visual treatment |
|-------------|-------|-----------------|
| None | Rectangular prism | Normal |
| One axis | Rectangle (flat plane) | 2D gradient on the plane |
| Two axes | Line segment | 1D gradient along the remaining axis |
| All three | Point | Just the axis handles at origin |

Axis handles remain draggable in all states — the user can always pull an axis back out.

## Technical Approach

### Platform
- **Web**: TypeScript + HTML Canvas 2D (at the repo root)
- **iOS**: Swift / SwiftUI Canvas (at `CubeColorPicker/`, as a Swift Package)
- **Future ports**: macOS (Swift/AppKit or SwiftUI)

### Rendering
- **HTML Canvas 2D** for isometric projection and face rendering
- Each face rendered as a 128×128 pixel gradient texture, affine-transformed to the parallelogram
- DPR-aware rendering (retina support)
- Target 60fps during interaction

### Architecture
- **Standalone ES module** with zero runtime dependencies
- CSS auto-injected into the JS bundle (no separate CSS import needed)
- Clean public API: `createCubeColorPicker(container, options)`
- Events: `on('change', callback)` / `off('change', callback)`
- Programmatic: `getColor()`, `setColor()`, `setMode()`, `destroy()`
- Color output includes `rgb`, `hsb`, `oklch`, and `hex`

### Build & Distribution
- **Vite** for development server and bundling
- **TypeScript** with declaration files
- Three output formats: ES module, CommonJS, UMD
- UMD exposes `window.CubeColorPicker` for script-tag usage
- Available via npm (`npm install cube-color-picker`) or CDN (`unpkg.com/cube-color-picker`)

### Project Structure
```
picker/
├── src/                         # Web implementation (TypeScript)
│   ├── index.ts                 # Public API and component entry point
│   ├── cube-renderer.ts         # Isometric projection, face rendering
│   ├── color-math.ts            # RGB↔HSB↔OKLCH conversion, gamut clamping
│   ├── interaction.ts           # Axis handle dragging, face click/drag, hit testing
│   ├── types.ts                 # Shared type definitions
│   └── style.css                # Styles for non-canvas UI elements
├── demo/
│   └── index.html               # Web demo page
├── CubeColorPicker/             # iOS implementation (Swift Package)
│   ├── Package.swift
│   ├── Sources/CubeColorPicker/
│   │   ├── Models/              # ColorTypes.swift, ColorMath.swift
│   │   ├── Renderer/            # IsometricProjection.swift, CubeRenderer.swift
│   │   ├── Interaction/         # CubeGestureHandler.swift
│   │   ├── State/               # CubePickerState.swift (ObservableObject)
│   │   └── Views/               # Composable SwiftUI views
│   ├── Tests/CubeColorPickerTests/
│   └── Demo/                    # XcodeGen-based demo app
├── package.json
├── tsconfig.json
├── vite.config.ts
└── SPEC.md                      # This file
```

## Resolved Decisions

1. **Axis labels**: Display channel labels at the back vertices.
2. **Touch targets**: All handles ≥44px hit area.
3. **Animation on mode switch**: 300ms ease-out cubic transition.
4. **Alpha channel**: Not supported. May be added later as a separate slider.
5. **Interaction model**: Three axis handles + face click (replaced original single-handle + axis-locking design, which couldn't reach all points without locking).
6. **State separation**: Cube extent and selected color are independent state.
7. **Cross-face dragging**: Color dot drags seamlessly across adjacent faces.
8. **No edge lines**: Face gradients provide sufficient visual structure without drawn edges.
9. **OKLCH gamut clamping**: Reduce chroma (binary search) while preserving lightness and hue.
10. **Controls option**: `controls: false` hides all UI below the cube for embedding.

## Open Questions

1. **Accessibility**: How should this control work for screen readers? Numeric inputs provide a fallback when controls are shown.
2. **Background color**: The component currently assumes a dark background. Should it adapt to light backgrounds?

## Success Criteria

- The 3D cube is immediately understandable — a new user can pick a color within seconds
- Axis handle dragging and face clicking feel responsive and smooth (60fps)
- The three-handle + face-click model provides full coverage of the 3D color space without any axis locking
- OKLCH mode shows meaningful gamut boundaries via natural chroma falloff
- Color output is accurate and matches standard hex values
- The component works as a drop-in module with a simple API
- The rendering approach scales to eventual native ports
