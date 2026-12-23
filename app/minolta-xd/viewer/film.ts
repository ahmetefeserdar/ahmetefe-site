// The two films, the two scenes, and how a negative becomes a scan.
import { blurOnFilm, centreWeighted, shakeOnFilm } from "./exposure.ts";

export type FilmId = "gold" | "hp5";
export type Film = {
  id: FilmId;
  name: string;
  iso: number;
  color: boolean;
  about: string;
  /** Colours of the roll: body, band and lettering. */
  roll: [string, string, string];
  label: string;
  /** Colour of the undeveloped film: the side facing the lens, and the back. */
  emulsion: string;
  base: string;
  /** Contrast of the negative, grain size in the scan's pixels, and grain strength. */
  gamma: number;
  grain: [number, number];
  /** Exponent for exposures past one second. An estimate. */
  slowdown: number;
};

export const FILMS: Film[] = [
  {
    id: "gold", name: "Kodak Gold 200", iso: 200, color: true,
    about: "Colour. Warm, with fine grain.",
    roll: ["#e9b21d", "#b3261e", "#241a08"], label: "GOLD 200", emulsion: "#a58a6c", base: "#2a1d1a",
    gamma: 0.62, grain: [1.3, 0.021], slowdown: 1.3,
  },
  {
    id: "hp5", name: "Ilford HP5 Plus 400", iso: 400, color: false,
    about: "Black and white. Faster, grittier.",
    roll: ["#f1f1ec", "#1f6a3f", "#141414"], label: "HP5 PLUS 400", emulsion: "#8d8a90", base: "#2b2a33",
    gamma: 0.64, grain: [1.6, 0.045], slowdown: 1.31,
  },
];
export const FILM = Object.fromEntries(FILMS.map(film => [film.id, film])) as Record<FilmId, Film>;

export type SceneId = "zurich" | "winterthur";
export type Scene = { id: SceneId; name: string; light: string; src: string; /** Estimated light, EV at ISO 100. */ ev: number; /** Metres to the subject. */ distance: number };
export const SCENES: Scene[] = [
  { id: "zurich", name: "Zürich, over the rooftops", light: "Grey winter day", src: new URL("./photos/zurich.jpg", import.meta.url).href, ev: 12, distance: 400 },
  { id: "winterthur", name: "Winterthur station", light: "Just after sunset", src: new URL("./photos/winterthur.jpg", import.meta.url).href, ev: 5, distance: 14 },
];
export const SCENE = Object.fromEntries(SCENES.map(scene => [scene.id, scene])) as Record<SceneId, Scene>;

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const encode = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

export type Picture = { image: HTMLImageElement; width: number; height: number; pixels: Uint8ClampedArray; /** Brightness the meter sees, 0 to 1. */ metered: number };

export async function loadPicture(scene: Scene): Promise<Picture> {
  const image = new Image();
  image.src = scene.src;
  await image.decode();
  const [width, height] = [1500, 1000];
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width, height });
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const metered = centreWeighted((u, v) => {
    const i = (Math.floor(v * height) * width + Math.floor(u * width)) * 4;
    return 0.2126 * LINEAR[pixels[i]] + 0.7152 * LINEAR[pixels[i + 1]] + 0.0722 * LINEAR[pixels[i + 2]];
  });
  return { image, width, height, pixels, metered };
}

/** Box blur run three times, close to a real lens's soft disc. */
function blur(data: Float32Array, width: number, height: number, radiusX: number, radiusY: number) {
  const pass = (source: Float32Array, step: number, line: number, lines: number, length: number, radius: number) => {
    const r = Math.round(radius);
    if (r < 1) return source;
    const out = new Float32Array(source.length);
    for (let l = 0; l < lines; l++) for (let c = 0; c < 3; c++) {
      const at = (i: number) => (l * line + Math.min(length - 1, Math.max(0, i)) * step) * 3 + c;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += source[at(i)];
      for (let i = 0; i < length; i++) {
        out[at(i)] = sum / (2 * r + 1);
        sum += source[at(i + r + 1)] - source[at(i - r)];
      }
    }
    return out;
  };
  let result = data;
  for (let i = 0; i < 3; i++) result = pass(pass(result, 1, width, height, width, radiusX / 1.7), width, 1, width, height, radiusY / 1.7);
  return result;
}

export type Shot = {
  film: FilmId; scene: SceneId; frame: number;
  seconds: number; aperture: number; focus: number;
  /** Stops above or below a normal exposure. */
  stops: number;
};
export type Developed = { negative: string; scan: string };

/** Exposes, develops and scans one frame. */
export function develop(picture: Picture, shot: Shot): Developed {
  const { width, height, pixels, metered } = picture;
  const film = FILM[shot.film];
  const scene = SCENE[shot.scene];
  const count = width * height;

  // Light reaching the film, where 0.18 is a normal middle grey.
  let light: Float32Array = new Float32Array(count * 3);
  const gain = (0.18 / metered) * 2 ** shot.stops;
  for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) light[i * 3 + c] = LINEAR[pixels[i * 4 + c]] * gain;

  // Focus blur, then the shake of a hand held camera, mostly sideways.
  const perCm = width / 3.6;
  const soft = Math.min(60, (blurOnFilm(scene.distance, shot.focus, shot.aperture) * perCm) / 2);
  const shake = (shakeOnFilm(shot.seconds) * perCm) / 2;
  if (soft > 0.7 || shake > 0.7) light = blur(light, width, height, Math.hypot(soft, shake), Math.hypot(soft, shake * 0.35));

  if (!film.color) for (let i = 0; i < count; i++) {
    // Panchromatic film sees blue a little more strongly than the eye does.
    const grey = 0.27 * light[i * 3] + 0.51 * light[i * 3 + 1] + 0.22 * light[i * 3 + 2];
    light.fill(grey, i * 3, i * 3 + 3);
  }
  // Bright light spreads inside the film, mostly red because that layer lies deepest.
  const glow = blur(light.map(v => Math.max(0, v - 1.1)), width, height, 9, 9);
  const spread = film.color ? [0.32, 0.12, 0.04] : [0.12, 0.12, 0.12];

  // Density: flat in deep shadow, a long straight line, then a slow shoulder.
  const curve = (exposure: number, gamma: number) => {
    const x = Math.log10(Math.max(exposure, 1e-5) / 0.18) + 1.0;
    const toe = 0.14 * Math.log(1 + Math.exp(x / 0.14));
    return (gamma * toe) / (1 + Math.max(0, toe - 1.6) * 0.45);
  };
  const density = new Float32Array(count * 3);
  let seed = 1 + shot.frame * 7919;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const noise = () => random() + random() + random() - 1.5;
  let grain: Float32Array = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const shared = noise();
    for (let c = 0; c < 3; c++) grain[i * 3 + c] = film.color ? shared * 0.8 + noise() * 0.4 : shared;
  }
  const [size, strength] = film.grain;
  const coarse = blur(grain, width, height, size, size);
  grain = grain.map((v, i) => v * 0.45 + coarse[i] * 2.6);
  let total = 0;
  for (let i = 0; i < density.length; i++) {
    const c = i % 3;
    const d = curve(light[i] + glow[i] * spread[c], film.gamma);
    density[i] = Math.max(0, d + grain[i] * strength * (0.45 + Math.sqrt(d)));
    total += d;
  }

  // The scanner evens out most of a wrong exposure, but not all of it. It cannot bring
  // back shadows the film never recorded, so thin negatives come out muddy and grainy.
  const mean = total / density.length;
  const usual = curve(0.18, film.gamma);
  const shift = (usual - mean) * 0.72;
  const normal = Math.abs(shot.stops) < 0.75 ? 0.35 : 1;
  const tone = (d: number) => {
    const x = (d + shift * normal - usual) / film.gamma;
    const value = 0.21 * 10 ** (x * 1.24);
    return value / (1 + value * 0.32) * 1.06 + 0.004;
  };
  const cast = film.color ? [1.09, 1.0, 0.85] : [1.01, 1, 0.98];
  const negative = new ImageData(width, height);
  const scan = new ImageData(width, height);
  // Colour film carries an orange mask, which the scan removes.
  const mask = film.color ? [0.9, 0.52, 0.3] : [0.78, 0.78, 0.8];
  for (let i = 0; i < count; i++) {
    const at = i * 3;
    const out = [tone(density[at]) * cast[0], tone(density[at + 1]) * cast[1], tone(density[at + 2]) * cast[2]];
    const grey = 0.3 * out[0] + 0.55 * out[1] + 0.15 * out[2];
    for (let c = 0; c < 3; c++) {
      const vivid = film.color ? grey + (out[c] - grey) * 1.17 : out[c];
      scan.data[i * 4 + c] = encode(Math.min(1, Math.max(0, vivid)));
      negative.data[i * 4 + c] = encode(mask[c] * 10 ** -(density[at + c] * 1.15));
    }
    scan.data[i * 4 + 3] = negative.data[i * 4 + 3] = 255;
  }
  return { negative: mount(negative, film, shot.frame, true), scan: mount(scan, film, shot.frame, false) };
}

/** Lays the frame on its strip of film, with the holes and edge printing showing. */
function mount(frame: ImageData, film: Film, number: number, negative: boolean) {
  const scale = frame.width / 36;
  const canvas = document.createElement("canvas");
  canvas.width = 41 * scale;
  canvas.height = 35 * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = negative ? (film.color ? "#d98a4e" : "#c4c4c9") : film.color ? "#0d0a09" : "#0b0b0b";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const image = document.createElement("canvas");
  Object.assign(image, { width: frame.width, height: frame.height });
  image.getContext("2d")!.putImageData(frame, 0, 0);
  ctx.drawImage(image, 2.5 * scale, 5.5 * scale);
  ctx.fillStyle = "#fbfaf6";
  for (let x = -0.4; x < 41; x += 4.75) for (const y of [2, 30.2]) {
    ctx.beginPath();
    ctx.roundRect((x + 1) * scale, y * scale, 1.98 * scale, 2.8 * scale, 0.5 * scale);
    ctx.fill();
  }
  ctx.fillStyle = negative ? "rgba(40,20,10,.75)" : film.color ? "#e59a2e" : "#d8d8d4";
  ctx.font = `600 ${1.35 * scale}px "Avenir Next", "Helvetica Neue", Arial, sans-serif`;
  ctx.textBaseline = "middle";
  ctx.fillText(film.label, 5 * scale, 1.02 * scale);
  ctx.fillText(`${number}`, 19 * scale, 34 * scale);
  ctx.fillText(`${number}A`, 36 * scale, 34 * scale);
  return canvas.toDataURL("image/jpeg", 0.9);
}
