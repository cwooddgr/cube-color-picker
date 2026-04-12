import type {
  RGBColor, ColorMode, Vec3,
  PickerOptions, ColorOutput, ColorChangeCallback, CubeColorPicker,
} from './types';
import { AXIS_LABELS, AXIS_MAX } from './types';
import { rgbToHsb, rgbToOklch, rgbToHex, hexToRgb, rgbToValues, valuesToRgb, valuesToChannels } from './color-math';
import { createRenderContext, render } from './cube-renderer';
import { createInteraction } from './interaction';
import './style.css';

export type { RGBColor, ColorMode, ColorOutput, PickerOptions, CubeColorPicker };

export function createCubeColorPicker(
  container: HTMLElement,
  options: PickerOptions = {},
): CubeColorPicker {
  const size = options.size ?? 300;
  const showControls = options.controls ?? true;
  let mode: ColorMode = options.mode ?? 'rgb';

  // cubeExtent: the cube dimensions (0–1 per axis), controlled by axis handles.
  // dotValues: the selected color (0–1 per axis), controlled by face clicks.
  // dotFace: which face the dot is placed on (0=top, 1=right, 2=left).
  const initialColor = options.initialColor
    ? rgbToValues(options.initialColor, mode)
    : { x: 0.7, y: 0.4, z: 0.85 };

  let cubeExtent: Vec3 = { x: 1, y: 1, z: 1 };
  let dotValues: Vec3 = { ...initialColor };
  let dotFace = 0; // start on the top face

  const listeners: Set<ColorChangeCallback> = new Set();

  // ── DOM ───────────────────────────────────────────────────────────────

  const root = document.createElement('div');
  root.className = 'cube-picker';

  const canvas = document.createElement('canvas');
  root.appendChild(canvas);

  const rc = createRenderContext(canvas, size);

  // Controls (hex, swatch, mode toggle, channels) — only if enabled
  let swatch: HTMLDivElement | null = null;
  let hexInput: HTMLInputElement | null = null;
  const channelInputs: HTMLInputElement[] = [];
  const channelLabels: HTMLLabelElement[] = [];

  if (showControls) {
    const controls = document.createElement('div');
    controls.className = 'cube-picker-controls';

    swatch = document.createElement('div');
    swatch.className = 'cube-picker-swatch';

    hexInput = document.createElement('input');
    hexInput.className = 'cube-picker-hex';
    hexInput.type = 'text';
    hexInput.spellcheck = false;

    const copyBtn = document.createElement('button');
    copyBtn.className = 'cube-picker-copy';
    copyBtn.textContent = '⎘';
    copyBtn.title = 'Copy hex';

    const modeToggle = document.createElement('div');
    modeToggle.className = 'cube-picker-mode-toggle';
    const rgbBtn = document.createElement('button');
    rgbBtn.textContent = 'RGB';
    const hsbBtn = document.createElement('button');
    hsbBtn.textContent = 'HSB';
    const oklchBtn = document.createElement('button');
    oklchBtn.textContent = 'OKLCH';
    modeToggle.appendChild(rgbBtn);
    modeToggle.appendChild(hsbBtn);
    modeToggle.appendChild(oklchBtn);

    controls.appendChild(swatch);
    controls.appendChild(hexInput);
    controls.appendChild(copyBtn);
    controls.appendChild(modeToggle);
    root.appendChild(controls);

    rgbBtn.addEventListener('click', () => switchMode('rgb'));
    hsbBtn.addEventListener('click', () => switchMode('hsb'));
    oklchBtn.addEventListener('click', () => switchMode('oklch'));

    copyBtn.addEventListener('click', () => {
      const hex = rgbToHex(valuesToRgb(dotValues, mode));
      navigator.clipboard.writeText(hex).then(() => {
        copyBtn.textContent = '✓';
        setTimeout(() => { copyBtn.textContent = '⎘'; }, 1200);
      });
    });

    hexInput.addEventListener('change', () => {
      const rgb = hexToRgb(hexInput!.value);
      if (rgb) {
        dotValues = rgbToValues(rgb, mode);
        cubeExtent = {
          x: Math.max(cubeExtent.x, dotValues.x),
          y: Math.max(cubeExtent.y, dotValues.y),
          z: Math.max(cubeExtent.z, dotValues.z),
        };
        emitChange();
        updateUI();
        scheduleRender();
      } else {
        updateUI();
      }
    });

    // Channel displays
    const channelRow = document.createElement('div');
    channelRow.className = 'cube-picker-channels';

    for (let i = 0; i < 3; i++) {
      const ch = document.createElement('div');
      ch.className = 'cube-picker-channel';
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'text';
      input.inputMode = 'numeric';
      ch.appendChild(label);
      ch.appendChild(input);
      channelRow.appendChild(ch);
      channelInputs.push(input);
      channelLabels.push(label);

      input.addEventListener('change', () => {
        const max = AXIS_MAX[mode];
        const val = parseFloat(input.value);
        if (isNaN(val)) { updateUI(); return; }
        const clamped = Math.max(0, Math.min(max[i], val));
        const keys: (keyof Vec3)[] = ['x', 'y', 'z'];
        const normalized = clamped / max[i];
        dotValues = { ...dotValues, [keys[i]]: normalized };
        if (normalized > cubeExtent[keys[i]]) {
          cubeExtent = { ...cubeExtent, [keys[i]]: normalized };
        }
        emitChange();
        updateUI();
        scheduleRender();
      });
    }
    root.appendChild(channelRow);

    const updateModeButtons = () => {
      rgbBtn.classList.toggle('active', mode === 'rgb');
      hsbBtn.classList.toggle('active', mode === 'hsb');
      oklchBtn.classList.toggle('active', mode === 'oklch');
    };
    updateModeButtons();
    // Expose for updateUI
    (root as any)._updateModeButtons = updateModeButtons;
  }

  container.appendChild(root);

  // ── Interaction ───────────────────────────────────────────────────────

  const interaction = createInteraction(
    canvas,
    () => cubeExtent,
    (ext) => { cubeExtent = ext; },
    () => dotValues,
    (dv, face) => { dotValues = dv; dotFace = face; emitChange(); updateUI(); },
    () => dotFace,
    () => rc.scale,
    () => rc.center,
    scheduleRender,
  );

  function switchMode(newMode: ColorMode): void {
    if (newMode === mode) return;
    const rgb = valuesToRgb(dotValues, mode);
    const oldDot = { ...dotValues };
    const oldExt = { ...cubeExtent };
    mode = newMode;
    const newDot = rgbToValues(rgb, mode);
    // Keep cube at full extent for new mode
    const newExt = { x: 1, y: 1, z: 1 };

    animateTransition(oldDot, newDot, oldExt, newExt, 300);
    updateUI();
  }

  // ── Animation ─────────────────────────────────────────────────────────

  let animationId: number | null = null;

  function animateTransition(
    fromDot: Vec3, toDot: Vec3,
    fromExt: Vec3, toExt: Vec3,
    durationMs: number,
  ): void {
    if (animationId !== null) cancelAnimationFrame(animationId);
    const start = performance.now();

    function tick(now: number) {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      const ease = 1 - Math.pow(1 - t, 3);

      dotValues = {
        x: fromDot.x + (toDot.x - fromDot.x) * ease,
        y: fromDot.y + (toDot.y - fromDot.y) * ease,
        z: fromDot.z + (toDot.z - fromDot.z) * ease,
      };
      cubeExtent = {
        x: fromExt.x + (toExt.x - fromExt.x) * ease,
        y: fromExt.y + (toExt.y - fromExt.y) * ease,
        z: fromExt.z + (toExt.z - fromExt.z) * ease,
      };

      renderFrame();
      emitChange();
      updateChannelValues();

      if (t < 1) {
        animationId = requestAnimationFrame(tick);
      } else {
        animationId = null;
      }
    }

    animationId = requestAnimationFrame(tick);
  }

  // ── Rendering ─────────────────────────────────────────────────────────

  let renderScheduled = false;

  function scheduleRender(): void {
    if (renderScheduled) return;
    renderScheduled = true;
    requestAnimationFrame(() => {
      renderScheduled = false;
      renderFrame();
    });
  }

  function renderFrame(): void {
    render(rc, cubeExtent, dotValues, dotFace, mode, interaction.state);
  }

  // ── UI updates ────────────────────────────────────────────────────────

  function updateUI(): void {
    if (!showControls) return;
    const rgb = valuesToRgb(dotValues, mode);
    const hex = rgbToHex(rgb);
    if (swatch) swatch.style.backgroundColor = hex;
    if (hexInput) hexInput.value = hex;
    updateChannelValues();
    if ((root as any)._updateModeButtons) (root as any)._updateModeButtons();
  }

  function updateChannelValues(): void {
    if (!showControls) return;
    const labels = AXIS_LABELS[mode];
    const channels = valuesToChannels(dotValues, mode);
    for (let i = 0; i < channelInputs.length; i++) {
      channelLabels[i].textContent = labels[i];
      channelInputs[i].value = String(channels[i]);
    }
  }

  // ── Events ────────────────────────────────────────────────────────────

  function emitChange(): void {
    const rgb = valuesToRgb(dotValues, mode);
    const output: ColorOutput = {
      rgb,
      hsb: rgbToHsb(rgb),
      oklch: rgbToOklch(rgb),
      hex: rgbToHex(rgb),
    };
    for (const cb of listeners) cb(output);
  }

  function getColor(): ColorOutput {
    const rgb = valuesToRgb(dotValues, mode);
    return { rgb, hsb: rgbToHsb(rgb), oklch: rgbToOklch(rgb), hex: rgbToHex(rgb) };
  }

  // ── Initialize ────────────────────────────────────────────────────────

  updateUI();
  renderFrame();

  // ── Public API ────────────────────────────────────────────────────────

  return {
    getColor,
    setColor(color: RGBColor) {
      dotValues = rgbToValues(color, mode);
      cubeExtent = {
        x: Math.max(cubeExtent.x, dotValues.x),
        y: Math.max(cubeExtent.y, dotValues.y),
        z: Math.max(cubeExtent.z, dotValues.z),
      };
      updateUI();
      scheduleRender();
    },
    setMode(m: ColorMode) {
      switchMode(m);
    },
    on(event: 'change', callback: ColorChangeCallback) {
      listeners.add(callback);
    },
    off(event: 'change', callback: ColorChangeCallback) {
      listeners.delete(callback);
    },
    destroy() {
      interaction.destroy();
      if (animationId !== null) cancelAnimationFrame(animationId);
      container.removeChild(root);
    },
  };
}
