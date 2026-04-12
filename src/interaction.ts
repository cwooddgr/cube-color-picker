import type { Vec2, Vec3 } from './types';
import {
  getAxisHandlePos,
  getAxisDirections,
  faceHitTest,
  FACES,
  type RenderState,
  DEFAULT_RENDER_STATE,
} from './cube-renderer';

const HANDLE_HIT_RADIUS = 22;

export function createInteraction(
  canvas: HTMLCanvasElement,
  getCubeExtent: () => Vec3,
  setCubeExtent: (v: Vec3) => void,
  getDotValues: () => Vec3,
  setDotValues: (v: Vec3, face: number) => void,
  getDotFace: () => number,
  getScale: () => number,
  getCenter: () => Vec2,
  requestRender: () => void,
) {
  const state: RenderState = { ...DEFAULT_RENDER_STATE };

  function canvasPoint(e: MouseEvent | Touch): Vec2 {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  // ── Hit testing ───────────────────────────────────────────────────────

  function hitTestAxisHandle(pt: Vec2): number {
    const ext = getCubeExtent();
    const scale = getScale();
    const center = getCenter();
    for (let i = 0; i < 3; i++) {
      const pos = getAxisHandlePos(i, ext, scale, center);
      const dx = pt.x - pos.x;
      const dy = pt.y - pos.y;
      if (dx * dx + dy * dy <= HANDLE_HIT_RADIUS * HANDLE_HIT_RADIUS) return i;
    }
    return -1;
  }

  function hitTestFace(pt: Vec2): { faceIndex: number; s: number; t: number } | null {
    const ext = getCubeExtent();
    const scale = getScale();
    const center = getCenter();
    // Test in reverse order (frontmost first)
    for (let fi = FACES.length - 1; fi >= 0; fi--) {
      const hit = faceHitTest(fi, pt, ext, scale, center);
      if (hit) return { faceIndex: fi, ...hit };
    }
    return null;
  }

  // ── Axis handle dragging (changes cubeExtent only) ────────────────────

  let dragAxis = -1;
  let dragStartMouse: Vec2 = { x: 0, y: 0 };
  let dragStartValue = 0;

  function startAxisDrag(axisIndex: number, pt: Vec2): void {
    dragAxis = axisIndex;
    dragStartMouse = pt;
    const ext = getCubeExtent();
    const keys: (keyof Vec3)[] = ['x', 'y', 'z'];
    dragStartValue = ext[keys[axisIndex]];
    state.draggingAxisHandle = axisIndex;
    canvas.style.cursor = 'grabbing';
    requestRender();
  }

  function applyAxisDrag(pt: Vec2): void {
    if (dragAxis < 0) return;

    const dx = pt.x - dragStartMouse.x;
    const dy = pt.y - dragStartMouse.y;
    const dirs = getAxisDirections();
    const dir = dirs[dragAxis];
    const scale = getScale();

    const dot = dx * dir.x + dy * dir.y;
    const delta = dot / scale;
    const newVal = Math.max(0, Math.min(1, dragStartValue + delta));

    const ext = getCubeExtent();
    const keys: (keyof Vec3)[] = ['x', 'y', 'z'];
    const newExtent = { ...ext, [keys[dragAxis]]: newVal };
    setCubeExtent(newExtent);

    // Clamp dotValues to stay within the new cube extent
    const dotVals = getDotValues();
    const dotFace = getDotFace();
    const face = dotFace >= 0 ? FACES[dotFace] : null;
    const newDot = { ...dotVals };

    if (face && dragAxis === face.fixedAxis) {
      // Fixed axis of the dot's face changed — dot tracks it
      (newDot as any)[keys[dragAxis]] = newVal;
    } else {
      // Varying axis or no face — clamp
      (newDot as any)[keys[dragAxis]] = Math.min(dotVals[keys[dragAxis]], newVal);
    }
    setDotValues(newDot, getDotFace());

    requestRender();
  }

  function endAxisDrag(): void {
    dragAxis = -1;
    state.draggingAxisHandle = -1;
  }

  // ── Face click/drag (changes dotValues only, not cubeExtent) ──────────

  let dragFace = -1;

  function startFaceDrag(faceIndex: number, s: number, t: number): void {
    dragFace = faceIndex;
    state.draggingFace = faceIndex;
    applyFaceClick(faceIndex, s, t);
    canvas.style.cursor = 'crosshair';
    requestRender();
  }

  function applyFaceDrag(pt: Vec2): void {
    if (dragFace < 0) return;

    const ext = getCubeExtent();
    const scale = getScale();
    const center = getCenter();

    // Try current face first
    let hit = faceHitTest(dragFace, pt, ext, scale, center);
    let targetFace = dragFace;

    // If cursor left the current face, try adjacent faces
    if (!hit) {
      for (let fi = FACES.length - 1; fi >= 0; fi--) {
        if (fi === dragFace) continue;
        hit = faceHitTest(fi, pt, ext, scale, center);
        if (hit) {
          targetFace = fi;
          break;
        }
      }
    }

    if (hit) {
      dragFace = targetFace;
      state.draggingFace = targetFace;
      applyFaceClick(targetFace, hit.s, hit.t);
    }
    requestRender();
  }

  function applyFaceClick(faceIndex: number, s: number, t: number): void {
    const face = FACES[faceIndex];
    const ext = getCubeExtent();
    const keys: (keyof Vec3)[] = ['x', 'y', 'z'];

    // The two varying axes are set from the click position (fraction of cubeExtent)
    // The fixed axis is set to the cube extent on that axis
    const newDot: Vec3 = { ...getDotValues() };
    (newDot as any)[keys[face.uAxis]] = s * ext[keys[face.uAxis]];
    (newDot as any)[keys[face.vAxis]] = t * ext[keys[face.vAxis]];
    (newDot as any)[keys[face.fixedAxis]] = ext[keys[face.fixedAxis]];

    setDotValues(newDot, faceIndex);
  }

  function endFaceDrag(): void {
    dragFace = -1;
    state.draggingFace = -1;
  }

  // ── Mouse events ──────────────────────────────────────────────────────

  function onMouseDown(e: MouseEvent): void {
    const pt = canvasPoint(e);

    const axisHit = hitTestAxisHandle(pt);
    if (axisHit >= 0) {
      e.preventDefault();
      startAxisDrag(axisHit, pt);
      return;
    }

    const faceHit = hitTestFace(pt);
    if (faceHit) {
      e.preventDefault();
      startFaceDrag(faceHit.faceIndex, faceHit.s, faceHit.t);
    }
  }

  function onMouseMove(e: MouseEvent): void {
    const pt = canvasPoint(e);

    if (dragAxis >= 0) {
      e.preventDefault();
      applyAxisDrag(pt);
      return;
    }

    if (dragFace >= 0) {
      e.preventDefault();
      applyFaceDrag(pt);
      return;
    }

    // Hover
    const axisHit = hitTestAxisHandle(pt);
    const faceHit = hitTestFace(pt);
    const newAxisHover = axisHit;
    const newFaceHover = axisHit >= 0 ? -1 : (faceHit ? faceHit.faceIndex : -1);

    if (newAxisHover !== state.hoveredAxisHandle || newFaceHover !== state.hoveredFace) {
      state.hoveredAxisHandle = newAxisHover;
      state.hoveredFace = newFaceHover;
      canvas.style.cursor = newAxisHover >= 0 ? 'grab' : newFaceHover >= 0 ? 'crosshair' : 'default';
      requestRender();
    }
  }

  function onMouseUp(_e: MouseEvent): void {
    const wasDragging = dragAxis >= 0 || dragFace >= 0;
    endAxisDrag();
    endFaceDrag();
    if (wasDragging) {
      state.hoveredAxisHandle = -1;
      state.hoveredFace = -1;
      canvas.style.cursor = 'default';
      requestRender();
    }
  }

  // ── Touch events ──────────────────────────────────────────────────────

  function onTouchStart(e: TouchEvent): void {
    if (e.touches.length !== 1) return;
    const pt = canvasPoint(e.touches[0]);

    const axisHit = hitTestAxisHandle(pt);
    if (axisHit >= 0) { e.preventDefault(); startAxisDrag(axisHit, pt); return; }

    const faceHit = hitTestFace(pt);
    if (faceHit) { e.preventDefault(); startFaceDrag(faceHit.faceIndex, faceHit.s, faceHit.t); }
  }

  function onTouchMove(e: TouchEvent): void {
    if (e.touches.length !== 1) return;
    const pt = canvasPoint(e.touches[0]);
    if (dragAxis >= 0) { e.preventDefault(); applyAxisDrag(pt); }
    else if (dragFace >= 0) { e.preventDefault(); applyFaceDrag(pt); }
  }

  function onTouchEnd(_e: TouchEvent): void {
    endAxisDrag();
    endFaceDrag();
    requestRender();
  }

  // ── Keyboard ──────────────────────────────────────────────────────────

  function onKeyDown(e: KeyboardEvent): void {
    const step = e.shiftKey ? 0.04 : 0.004;
    const dotVals = getDotValues();
    const ext = getCubeExtent();
    const dirs = getAxisDirections();
    let screenDx = 0, screenDy = 0;

    switch (e.key) {
      case 'ArrowRight': screenDx = 1; break;
      case 'ArrowLeft': screenDx = -1; break;
      case 'ArrowUp': screenDy = -1; break;
      case 'ArrowDown': screenDy = 1; break;
      default: return;
    }

    e.preventDefault();
    const newDot = { ...dotVals };
    const keys: (keyof Vec3)[] = ['x', 'y', 'z'];

    for (let i = 0; i < 3; i++) {
      const dot = screenDx * dirs[i].x + screenDy * dirs[i].y;
      if (Math.abs(dot) > 0.3) {
        const v = dotVals[keys[i]] + step * Math.sign(dot);
        newDot[keys[i]] = Math.max(0, Math.min(ext[keys[i]], v));
      }
    }

    setDotValues(newDot, getDotFace());
    requestRender();
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────

  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd);
  canvas.addEventListener('keydown', onKeyDown);
  canvas.setAttribute('tabindex', '0');

  function destroy(): void {
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('touchstart', onTouchStart);
    canvas.removeEventListener('touchmove', onTouchMove);
    canvas.removeEventListener('touchend', onTouchEnd);
    canvas.removeEventListener('keydown', onKeyDown);
  }

  return { state, destroy };
}
