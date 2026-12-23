// WCAG relative luminance of an hsl() colour, so the palette can be checked
// against the paper before it reaches the page.
export function hslLuminance(hue: number, saturation: number, lightness: number) {
  const chroma = (saturation / 100) * Math.min(lightness / 100, 1 - lightness / 100);
  const channel = (offset: number) => {
    const k = (offset + hue / 30) % 12;
    const value = lightness / 100 - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4);
}

// The lightest — so the most vivid — lightness that still clears `target`
// against the paper. Amber and Forest at full brightness reach barely 1.5:1
// unaided, which is why the accent is graded rather than used raw for text.
export function readableLightness(hue: number, saturation: number, paperLuminance: number, target: number) {
  let low = 0;
  let high = 100;
  for (let step = 0; step < 18; step += 1) {
    const mid = (low + high) / 2;
    if ((paperLuminance + 0.05) / (hslLuminance(hue, saturation, mid) + 0.05) >= target) low = mid;
    else high = mid;
  }
  return Math.floor(low);
}

// Paper white balance, in Kelvin. The simple mode offers two presets; the
// precision modes expose the whole range.
export const WARM_KELVIN = 3200;
export const COOL_KELVIN = 5600;
export const MIN_KELVIN = 2700;
export const MAX_KELVIN = 6500;

// Signed tint strength: 1 at 3200K (the original warm paper), 0 at a neutral
// 5000K, and negative towards daylight, reaching -1 at 6500K.
export const kelvinTint = (kelvin: number) => kelvin <= 5000 ? (5000 - kelvin) / 1800 : -(kelvin - 5000) / 1500;
