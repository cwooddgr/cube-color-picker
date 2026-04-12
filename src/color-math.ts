import type { RGBColor, HSBColor, Vec3, ColorMode } from './types';
import { AXIS_MAX } from './types';

/** Convert RGB to HSB. */
export function rgbToHsb(rgb: RGBColor): HSBColor {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }

  const s = max === 0 ? 0 : (d / max) * 100;
  const brightness = max * 100;

  return { h, s, b: brightness };
}

/** Convert HSB to RGB. */
export function hsbToRgb(hsb: HSBColor): RGBColor {
  const h = hsb.h;
  const s = hsb.s / 100;
  const v = hsb.b / 100;

  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;

  let r1: number, g1: number, b1: number;
  if (h < 60) { r1 = c; g1 = x; b1 = 0; }
  else if (h < 120) { r1 = x; g1 = c; b1 = 0; }
  else if (h < 180) { r1 = 0; g1 = c; b1 = x; }
  else if (h < 240) { r1 = 0; g1 = x; b1 = c; }
  else if (h < 300) { r1 = x; g1 = 0; b1 = c; }
  else { r1 = c; g1 = 0; b1 = x; }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

/** Convert RGB to hex string. */
export function rgbToHex(rgb: RGBColor): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
    .toString(16).padStart(2, '0');
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

/** Parse hex string to RGB. Returns null if invalid. */
export function hexToRgb(hex: string): RGBColor | null {
  const match = hex.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!match) return null;
  return {
    r: parseInt(match[1], 16),
    g: parseInt(match[2], 16),
    b: parseInt(match[3], 16),
  };
}

/** Convert normalized 0–1 axis values to an RGB color based on current mode. */
export function valuesToRgb(values: Vec3, mode: ColorMode): RGBColor {
  if (mode === 'rgb') {
    return {
      r: Math.round(values.x * 255),
      g: Math.round(values.y * 255),
      b: Math.round(values.z * 255),
    };
  } else {
    return hsbToRgb({
      h: values.x * 360,
      s: values.y * 100,
      b: values.z * 100,
    });
  }
}

/** Convert an RGB color to normalized 0–1 axis values for the given mode. */
export function rgbToValues(rgb: RGBColor, mode: ColorMode): Vec3 {
  if (mode === 'rgb') {
    return { x: rgb.r / 255, y: rgb.g / 255, z: rgb.b / 255 };
  } else {
    const hsb = rgbToHsb(rgb);
    return { x: hsb.h / 360, y: hsb.s / 100, z: hsb.b / 100 };
  }
}

/** Get raw channel values from normalized values. */
export function valuesToChannels(values: Vec3, mode: ColorMode): [number, number, number] {
  const max = AXIS_MAX[mode];
  return [
    Math.round(values.x * max[0]),
    Math.round(values.y * max[1]),
    Math.round(values.z * max[2]),
  ];
}

/**
 * Compute the RGB color for a point on a cube face.
 * faceAxis: which axis is fixed (0=x, 1=y, 2=z)
 * u, v: normalized 0–1 coordinates on the face
 * fixedValue: the normalized value of the fixed axis
 * The two varying axes are the other two in order.
 */
export function faceColor(
  faceAxis: number,
  u: number,
  v: number,
  fixedValue: number,
  mode: ColorMode,
): RGBColor {
  let values: Vec3;
  if (faceAxis === 0) {
    values = { x: fixedValue, y: u, z: v };
  } else if (faceAxis === 1) {
    values = { x: u, y: fixedValue, z: v };
  } else {
    values = { x: u, y: v, z: fixedValue };
  }
  return valuesToRgb(values, mode);
}
