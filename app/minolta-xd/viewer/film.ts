// The films, the scenes, and how a negative becomes a scan.
import { blurOnFilm, centreWeighted, shakeOnFilm } from "./exposure.ts";

export type FilmId = "ektar" | "gold" | "hp5" | "portra" | "cinestill" | "delta";
export type Film = {
  id: FilmId;
  name: string;
  /** Without maker and speed, for the shelf of films. */
  short: string;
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
  /** Contrast of the scan, strength of its colours, and the tint it keeps. */
  contrast: number;
  vivid: number;
  cast: [number, number, number];
  /** Light that spreads inside the film: how much of each colour, and how far in the scan's pixels. */
  glow: [number, number, number];
  reach: number;
  /** Film without a backing that stops the glow: lamps get a halo of this strength, even small ones. */
  halo?: number;
  /** How strongly each layer sees daylight. Film made for lamps sees too much blue. */
  balance?: [number, number, number];
};

// Slowest first. Grain, contrast and colour are matched by eye to what the makers describe.
export const FILMS: Film[] = [
  {
    id: "ektar", name: "Kodak Ektar 100", short: "Ektar", iso: 100, color: true,
    about: "Vivid colour, finest grain. For sun.",
    roll: ["#ecb136", "#231f20", "#c3241b"], label: "EKTAR 100", emulsion: "#a3866a", base: "#2a1c19",
    gamma: 0.68, grain: [1.1, 0.012], slowdown: 1.3, contrast: 1.18, vivid: 1.42, cast: [1.05, 1, 0.91], glow: [0.28, 0.1, 0.04], reach: 9,
  },
  {
    id: "gold", name: "Kodak Gold 200", short: "Gold", iso: 200, color: true,
    about: "Warm colour, fine grain.",
    roll: ["#e9b21d", "#b3261e", "#241a08"], label: "GOLD 200", emulsion: "#a58a6c", base: "#2a1d1a",
    gamma: 0.62, grain: [1.3, 0.021], slowdown: 1.3, contrast: 1.14, vivid: 1.17, cast: [1.09, 1, 0.85], glow: [0.32, 0.12, 0.04], reach: 9,
  },
  {
    id: "hp5", name: "Ilford HP5 Plus 400", short: "HP5 Plus", iso: 400, color: false,
    about: "Black and white, some grit.",
    roll: ["#f1f1ec", "#1f6a3f", "#141414"], label: "HP5 PLUS 400", emulsion: "#8d8a90", base: "#2b2a33",
    gamma: 0.64, grain: [1.6, 0.045], slowdown: 1.31, contrast: 1.16, vivid: 1, cast: [1.01, 1, 0.98], glow: [0.12, 0.12, 0.12], reach: 9,
  },
  {
    id: "portra", name: "Kodak Portra 800", short: "Portra", iso: 800, color: true,
    about: "Soft, natural colour. For dusk.",
    roll: ["#f4b52c", "#635bc1", "#201c1b"], label: "PORTRA 800", emulsion: "#a08870", base: "#2b1e1c",
    gamma: 0.56, grain: [1.5, 0.031], slowdown: 1.3, contrast: 0.98, vivid: 1.08, cast: [1.05, 1, 0.92], glow: [0.3, 0.12, 0.05], reach: 9,
  },
  {
    id: "cinestill", name: "CineStill 800T", short: "CineStill", iso: 800, color: true,
    about: "For lamp light. Red glow, blue daylight.",
    roll: ["#c92a20", "#141212", "#ffffff"], label: "CINESTILL 800", emulsion: "#9c8878", base: "#2a201f",
    gamma: 0.57, grain: [1.5, 0.034], slowdown: 1.3, contrast: 1.04, vivid: 1.12, cast: [1, 1, 1], glow: [1, 0.17, 0.06], reach: 13, halo: 0.55, balance: [0.8, 1, 1.42],
  },
  {
    id: "delta", name: "Ilford Delta 3200", short: "Delta", iso: 3200, color: false,
    about: "Black and white for the dark. Coarse grain.",
    roll: ["#f1f1ec", "#17161a", "#5b4da8"], label: "DELTA 3200", emulsion: "#87848b", base: "#2a2932",
    gamma: 0.6, grain: [2.1, 0.075], slowdown: 1.33, contrast: 1.08, vivid: 1, cast: [1.01, 1, 0.98], glow: [0.14, 0.14, 0.14], reach: 10,
  },
];
export const FILM = Object.fromEntries(FILMS.map(film => [film.id, film])) as Record<FilmId, Film>;

export type SceneId = "bosphorus" | "geraniums" | "mercedes" | "zurich" | "gull" | "winterthur" | "opera" | "fountain";
export type Scene = { id: SceneId; name: string; light: string; src: string; /** A small copy for the list. */ small: string; /** Light for the meter, EV at ISO 100. */ ev: number; /** Metres to the subject. An estimate. */ distance: number };
// Brightest first. `ev` comes from the settings each photo was taken with, and how bright its middle turned out.
export const SCENES: Scene[] = [
  { id: "bosphorus", name: "Bosphorus", light: "Bright sun", src: new URL("./photos/bosphorus.jpg", import.meta.url).href, small: new URL("./photos/small/bosphorus.jpg", import.meta.url).href, ev: 15, distance: 1000 },
  { id: "geraniums", name: "Geraniums", light: "Full sun", src: new URL("./photos/geraniums.jpg", import.meta.url).href, small: new URL("./photos/small/geraniums.jpg", import.meta.url).href, ev: 14, distance: 0.5 },
  { id: "mercedes", name: "Mercedes", light: "Sunny", src: new URL("./photos/mercedes.jpg", import.meta.url).href, small: new URL("./photos/small/mercedes.jpg", import.meta.url).href, ev: 14, distance: 2 },
  { id: "zurich", name: "Zürich", light: "Grey day", src: new URL("./photos/zurich.jpg", import.meta.url).href, small: new URL("./photos/small/zurich.jpg", import.meta.url).href, ev: 12, distance: 400 },
  { id: "gull", name: "Gull", light: "Dull day", src: new URL("./photos/gull.jpg", import.meta.url).href, small: new URL("./photos/small/gull.jpg", import.meta.url).href, ev: 8, distance: 3 },
  { id: "winterthur", name: "Winterthur", light: "Dusk", src: new URL("./photos/winterthur.jpg", import.meta.url).href, small: new URL("./photos/small/winterthur.jpg", import.meta.url).href, ev: 7, distance: 14 },
  { id: "opera", name: "Opera house", light: "Night", src: new URL("./photos/opera.jpg", import.meta.url).href, small: new URL("./photos/small/opera.jpg", import.meta.url).href, ev: 6.3, distance: 30 },
  { id: "fountain", name: "Red tram", light: "Night", src: new URL("./photos/fountain.jpg", import.meta.url).href, small: new URL("./photos/small/fountain.jpg", import.meta.url).href, ev: 5.5, distance: 5 },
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
  for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) light[i * 3 + c] = LINEAR[pixels[i * 4 + c]] * gain * (film.balance?.[c] ?? 1);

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
  // A photo cannot store how bright a lamp really is, so a halo starts from what is nearly white in it.
  // In daylight that is only a pale surface, so the halo fades as the scene gets brighter.
  const lamps = Math.min(1, Math.max(0.12, (9.5 - SCENE[shot.scene].ev) / 2.5));
  const lamp = (i: number) => Math.max(0, Math.min(1, light[i - (i % 3) + 1] / gain - 0.8) / 0.2);
  const glow = blur(light.map((v, i) => (film.halo ? lamp(i) : Math.max(0, v - 1.1))), width, height, film.reach, film.reach);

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
  const spill = (v: number) => (film.halo ? (film.halo * lamps * 2 ** shot.stops * v) / (v + 0.07) : v);
  let total = 0;
  for (let i = 0; i < density.length; i++) {
    const c = i % 3;
    const d = curve(light[i] + spill(glow[i]) * film.glow[c], film.gamma);
    density[i] = Math.max(0, d + grain[i] * strength * (0.45 + Math.sqrt(d)));
    total += d;
  }

  // The scanner evens out most of a wrong exposure, but not all of it. It cannot bring
  // back shadows the film never recorded, so thin negatives come out muddy and grainy.
  const mean = total / density.length;
  const usual = curve(0.18, film.gamma);
  const shift = (usual - mean) * 0.72;
  const normal = Math.abs(shot.stops) < 0.75 ? 0.35 : 1;
  const plain = (d: number) => {
    const x = (d - usual) / film.gamma;
    const value = 0.21 * 10 ** (x * film.contrast);
    return value / (1 + value * 0.32) * 1.06 + 0.004;
  };
  // Clear film becomes near black in the scan, so soft films do not turn milky.
  const black = plain(0) * 0.8;
  const tone = (d: number) => Math.max(0, plain(d + shift * normal) - black);
  const { cast } = film;
  const negative = new ImageData(width, height);
  const scan = new ImageData(width, height);
  // Colour film carries an orange mask, which the scan removes.
  const mask = film.color ? [0.9, 0.52, 0.3] : [0.78, 0.78, 0.8];
  for (let i = 0; i < count; i++) {
    const at = i * 3;
    const out = [tone(density[at]) * cast[0], tone(density[at + 1]) * cast[1], tone(density[at + 2]) * cast[2]];
    const grey = 0.3 * out[0] + 0.55 * out[1] + 0.15 * out[2];
    for (let c = 0; c < 3; c++) {
      const vivid = film.color ? grey + (out[c] - grey) * film.vivid : out[c];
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
