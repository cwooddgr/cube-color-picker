# 3D Cube Color Picker — Product Specification

## Overview

A color picker control that renders a solid 3D rectangular prism (cube when all values are equal) in an isometric projection, oriented so three faces are equally visible. The user selects colors by dragging a handle located at the nearest vertex, which resizes the prism along its axes — each axis corresponding to a color channel. The three visible faces display 2D color gradients that update in real time as the handle moves.

## Core Concept

### The Cube

The prism is displayed in a true isometric projection (camera rotated ~35.26° from horizontal, 45° around vertical), giving equal visual weight to all three visible faces. The **far vertex** (diagonally opposite the viewer) is fixed at the **origin** of the color space (0, 0, 0). The **near vertex** (closest to the viewer) represents the **currently selected color** and hosts the draggable handle.

The three edges emanating from the far vertex toward the viewer define the three color axes. The prism's extent along each axis equals the current value of that channel.

```
        (0,0,0) ─── far vertex (origin, fixed)
       / |    \
      /  |     \
     /   |      \
    ◇────┼───────◇    ← adjacent vertices
    |    |       |
    |    ◇───────◇
    |   /        |
    |  /         |
    | /          |
    ◆            ← near vertex (handle = selected color)
```

### Axis-to-Channel Mapping

Two modes, toggled by a setting:

| Mode | Axis 1 (e.g. right-up edge) | Axis 2 (e.g. left-up edge) | Axis 3 (e.g. vertical edge) |
|------|----------------------------|---------------------------|----------------------------|
| **RGB** | Red (0–255) | Green (0–255) | Blue (0–255) |
| **HSB** | Hue (0–360°) | Saturation (0–100%) | Brightness (0–100%) |

The specific axis-to-edge assignment should feel natural and be consistent. The exact mapping (which edge gets which channel) will be determined during implementation based on what feels most intuitive visually — e.g., brightness on the vertical axis in HSB mode is a natural choice.

### The Faces

Each visible face is a 2D plane defined by two of the three axes. The face displays the **2D color gradient** for those two channels, with the third channel fixed at its current value (set by the handle position).

For example, in RGB mode, if the selected color is (200, 150, 100):
- **Face A** (Red × Green plane): shows the R-G gradient at Blue=100
- **Face B** (Red × Blue plane): shows the R-B gradient at Green=150
- **Face C** (Green × Blue plane): shows the G-B gradient at Red=200

Each face extends from 0 to the current value on each of its two axes. The color at any point on a face is computed from the two varying axis values at that point plus the fixed third axis value.

The faces update in real time as the handle is dragged.

### Axis Labels

The three "back" vertices (the vertices adjacent to the far origin vertex) each display a label for the channel that axis represents. For example, in RGB mode, the vertex at the end of the red axis is labeled "R", green is "G", blue is "B". In HSB mode: "H", "S", "B". Labels sit at the back of the cube, away from the handle, so they don't clutter the interaction area.

### The Handle

The handle is a visible, interactive control at the near vertex. Visual treatment:
- A circle, diamond, or crosshair rendered at the vertex position
- Clearly communicates "draggable" (cursor change on hover, slight scale on hover)
- Displays the selected color as a fill or border
- The hit area is generously sized (~44px minimum diameter) for comfortable use on touch devices — the visual indicator can be smaller than the touch target

**Dragging behavior:**
- The handle moves in 2D screen space; movement is projected onto the currently active (unlocked) 3D axes
- The prism resizes in real time as the handle moves
- The handle is clamped to valid axis ranges (cannot go below 0 or above max)

### Axis Constraints

The user can constrain handle movement to specific axes by clicking on the axis lines:

- **All three axes active** (default): handle moves freely in 3D projected onto 2D
- **Two axes active**: handle moves freely in the plane defined by those two axes; the third is locked
- **One axis active**: handle moves only along that axis; the other two are locked

Visual feedback:
- **Active axes**: rendered with a brighter/thicker stroke, possibly with a subtle glow or distinct color
- **Locked axes**: rendered dimmer or dashed
- Clicking an axis line toggles its active/locked state
- There should always be at least one active axis (clicking the last active axis has no effect, or re-activates all three)

## Color Space Details

### RGB Mode
- All three channels range 0–255
- Each face gradient is a straightforward bilinear interpolation of two channels
- Black (0,0,0) is at the far vertex; the selected color is at the handle

### HSB Mode
- Hue: 0–360° (wrapping — 0° and 360° are both red)
- Saturation: 0–100%
- Brightness: 0–100%
- The hue axis gradient should visually cycle through the spectrum
- Black is at Brightness=0; White is at Saturation=0, Brightness=100%
- Far vertex is (H=0, S=0, B=0), which is black

### Mode Switching
- A toggle or segmented control allows switching between RGB and HSB
- When switching modes, the current color is preserved (converted between color spaces)
- The cube **animates** its resize transition to the equivalent values in the new space — the prism smoothly morphs from its current dimensions to the new ones, and the face gradients crossfade or interpolate during the transition
- Animation duration should be short (~300ms) with an ease-out curve so it feels responsive but visible

## UI Components

### Primary: The 3D Cube Viewport
- The cube rendering area, taking up the majority of the component
- Supports mouse/touch interaction for handle dragging and axis toggling
- Should render at a size that's comfortable for precise color selection (~200–400px per side of the viewport)

### Color Output Display
- **Color swatch**: a rectangle or circle filled with the currently selected color
- **Hex value**: displayed as `#RRGGBB`, editable — typing a valid hex value updates the cube
- **Channel values**: show the numeric values for each channel (R, G, B and/or H, S, B)
- **Copy button**: copies the hex value to the clipboard, with brief visual confirmation

### Mode Toggle
- Segmented control or toggle switch for RGB / HSB
- Compact, placed near the channel value display

### Layout
- The cube viewport is the dominant element
- Output display and controls are below or beside the cube
- The entire component should work at a minimum width of ~300px

## Interaction Details

### Handle Dragging
1. User presses (mousedown/touchstart) on the handle
2. As the pointer moves, compute the delta in screen space
3. Project the screen-space delta onto each active axis's screen-space direction
4. Update each active axis's value by the projected amount, clamped to [0, max]
5. Redraw the cube at the new dimensions with updated face gradients
6. On release, finalize the value

### Axis Clicking
1. User clicks on an axis line (not the handle)
2. Toggle that axis between active and locked
3. Update the axis visual treatment
4. If this would result in zero active axes, either prevent it or re-activate all three

### Direct Value Entry
1. User clicks the hex display or a channel value field
2. Field becomes editable
3. On valid input, update the cube and handle position to reflect the new color
4. On invalid input, revert to previous value

### Keyboard Support
- Arrow keys nudge the handle along active axes (single-unit increments)
- Shift+Arrow for larger increments (e.g., 10 units)
- Tab to cycle focus between hex field, channel fields, and mode toggle

## Degenerate States

When one or more axis values are 0, the cube degenerates:

| Axes at zero | Shape | Visual treatment |
|-------------|-------|-----------------|
| None | Rectangular prism | Normal — three faces visible |
| One axis | Rectangle (flat plane) | Show the plane with its 2D gradient; the zero-length axis is a line |
| Two axes | Line segment | Show the line with a 1D gradient along the remaining axis |
| All three | Point | Show just the handle at the origin (color is black in RGB, or mode-dependent in HSB) |

In degenerate states:
- The handle remains draggable — the user can pull it back out along locked-zero axes (if those axes are active)
- The axis lines for zero-value axes should still be visible (as thin lines extending from the origin) so they can be clicked/toggled and so the handle can be dragged along them

## Technical Approach

### Platform
- **Initial implementation**: Web (TypeScript)
- **Future ports**: iOS (Swift/SwiftUI), macOS (Swift/AppKit or SwiftUI)

### Rendering
- Use **HTML Canvas 2D** for the isometric projection and face rendering
- Each face is a parallelogram in screen space; fill with computed pixel data (`ImageData`) for accurate 2D color gradients
- Alternatively, evaluate **WebGL** if Canvas 2D performance is insufficient for real-time gradient updates during dragging
- Target 60fps during handle dragging

### Architecture
- Build as a **standalone ES module** with no framework dependencies
- Expose a clean API for:
  - Setting/getting the current color
  - Listening for color change events
  - Configuring mode (RGB/HSB)
  - Programmatic axis locking
- Package for npm distribution
- Include a demo page for development and showcasing

### Build Tooling
- **Vite** for development server and bundling
- **TypeScript** for type safety
- No UI framework (vanilla DOM for the surrounding controls)
- CSS for layout and styling of non-canvas UI elements

### Project Structure
```
picker/
├── src/
│   ├── index.ts              # Public API and component entry point
│   ├── cube-renderer.ts      # Isometric projection, face rendering
│   ├── color-math.ts         # RGB↔HSB conversion, gradient computation
│   ├── interaction.ts        # Handle dragging, axis toggling, hit testing
│   ├── types.ts              # Shared type definitions
│   └── style.css             # Styles for non-canvas UI elements
├── demo/
│   └── index.html            # Demo page
├── package.json
├── tsconfig.json
├── vite.config.ts
└── SPEC.md                   # This file
```

## Resolved Decisions

1. **Axis labels**: Display channel labels (R/G/B or H/S/B) at the back vertices — clear without cluttering the interaction area.
2. **Touch targets**: Handle hit area is ≥44px for comfortable touch interaction. Visual indicator can be smaller.
3. **Animation on mode switch**: Cube animates smoothly (~300ms ease-out) between RGB and HSB dimensions.
4. **Alpha channel**: Not supported in v1. May be added later as a separate slider.

## Open Questions

1. **Accessibility**: How should this control work for screen readers or users who cannot perceive the 3D visualization? A fallback to the numeric inputs may be sufficient.
2. **Background color**: The cube will look different against light vs. dark backgrounds. Should the component enforce its own background, or adapt?

## Success Criteria

- The 3D cube is immediately understandable — a new user should be able to figure out how to pick a color within seconds
- Handle dragging feels responsive and smooth (60fps)
- The axis constraint system is discoverable and intuitive
- Color output is accurate and matches standard hex values
- The component works as a drop-in module with a simple API
- The rendering approach scales to the eventual native ports (the isometric math and color logic should be portable)
