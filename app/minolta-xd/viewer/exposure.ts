// How the XD measures light and sets an exposure. Follows the owner's manual (pages 22 to
// 35) and the service manual (pages 16 to 18). No drawing here, so it can be tested alone.

export type Mode = "M" | "A" | "S";
export type Speed = "O" | "B" | "X" | number;

/** The dial, in order. Numbers are fractions of a second, so 125 is 1/125 s. */
export const SPEEDS: Speed[] = ["O", "B", "X", 1, 2, 4, 8, 15, 30, 60, 125, 250, 500, 1000];
export const APERTURES = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
/** The finder's scale reaches past this lens, to suit others. */
export const APERTURE_SCALE = [32, 22, 16, 11, 8, 5.6, 4, 2.8, 2, 1.4];
export const SPEED_SCALE = [1000, 500, 250, 125, 60, 30, 15, 8, 4, 2, 1];
export const FILM_SPEEDS = [12, 16, 20, 25, 32, 40, 50, 64, 80, 100, 125, 160, 200, 250, 320, 400, 500, 640, 800, 1000, 1250, 1600, 2000, 2500, 3200];
export const DISTANCES = [0.45, 0.5, 0.6, 0.8, 1, 1.2, 1.5, 2, 3, 5, 7, 10, 14, 30, 1000];
export const COMPENSATIONS = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2];
const SMALLEST = APERTURES.at(-1)!;
/** The manual says "1 s or longer" when the lower arrow lights. Where it stops is a guess. */
const LONGEST = 8;

export type Settings = { mode: Mode; speed: Speed; aperture: number; iso: number; compensation: number };
export type Meter = {
  /** What the finder's scale is showing. */
  scale: "speed" | "aperture";
  /** The light that is on: an arrow, a position between scale marks, or neither. */
  light: "over" | "under" | number;
};
export type Exposure = { seconds: number | "bulb"; aperture: number };

// Marked numbers are rounded. These are the true values, one stop apart.
const trueAperture = (marked: number) => Math.SQRT2 ** Math.round(2 * Math.log2(marked));
const trueSeconds = (speed: number) => 2 ** -Math.round(Math.log2(speed));
const WIDEST = trueAperture(APERTURES[0]);
const FASTEST = trueSeconds(1000);
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** `ev` is the scene's light as the meter weighs it, for ISO 100. */
export function expose({ mode, speed, aperture, iso, compensation }: Settings, ev: number): Exposure & { meter: Meter } {
  const set = trueAperture(aperture);
  // Light left after allowing for the film and the adjustment lever.
  const light = 2 ** ev * (iso / 100) / 2 ** compensation;
  const secondsAt = (n: number) => n ** 2 / light;
  const scale = mode === "S" ? "aperture" : "speed";

  // O, B and X work the same in every mode, and light the upper arrow.
  if (typeof speed === "string") return { seconds: speed === "B" ? "bulb" : 1 / 100, aperture: set, meter: { scale, light: "over" } };

  if (mode === "S") {
    const wanted = Math.sqrt(trueSeconds(speed) * light);
    // The blades stop at the ring's setting. With less than the green number set, the finder
    // cannot tell which aperture it will use, so it shows arrows or nothing.
    const chosen = clamp(wanted, WIDEST, set);
    const slack = 2 ** (1 / 4);
    const light_ = wanted > set * slack ? "over" : wanted < WIDEST / slack ? "under" : aperture === SMALLEST ? wanted : NaN;
    const inside = wanted >= WIDEST && wanted <= set;
    return { seconds: inside ? trueSeconds(speed) : clamp(secondsAt(chosen), FASTEST, LONGEST), aperture: chosen, meter: { scale, light: light_ } };
  }

  const ideal = secondsAt(set);
  const meter: Meter = { scale, light: ideal < FASTEST / Math.SQRT2 ? "over" : ideal > Math.SQRT1_2 ? "under" : 1 / ideal };
  return { seconds: mode === "M" ? trueSeconds(speed) : clamp(ideal, FASTEST, LONGEST), aperture: set, meter };
}

/**
 * Which of the ten round lights is lit, or -1 for none. The lower arrow sits beside the
 * scale's "1", so one second and longer light that instead.
 */
export function litMark({ scale, light }: Meter) {
  if (typeof light === "string" || Number.isNaN(light)) return -1;
  const marks = scale === "speed" ? SPEED_SCALE.slice(0, 10) : APERTURE_SCALE;
  const apart = marks.map(mark => Math.abs(Math.log2(mark / light)));
  return apart.indexOf(Math.min(...apart));
}

/**
 * Every light that is on. The scale moves smoothly from one figure to the next, so near the
 * halfway point both glow. The service manual treats more than three at once as a fault.
 */
export function litMarks(meter: Meter): number[] {
  const nearest = litMark(meter);
  if (nearest < 0) return [];
  const marks = meter.scale === "speed" ? SPEED_SCALE.slice(0, 10) : APERTURE_SCALE;
  const perStop = meter.scale === "speed" ? 1 : 2;
  const off = (i: number) => perStop * Math.abs(Math.log2(marks[i] / (meter.light as number)));
  const other = [nearest - 1, nearest + 1].find(i => marks[i] !== undefined && off(i) < 0.68);
  return other === undefined ? [nearest] : [nearest, other];
}

/** What the camera is about to do, in one line, for the mode in use, with a warning if it will shake. */
export function advice(settings: Settings, ev: number): string {
  const { seconds } = expose(settings, ev);
  return plainAdvice(settings, ev) + (seconds !== "bulb" && shakes(seconds) ? ". Slow: your hands will blur it" : "");
}

function plainAdvice(settings: Settings, ev: number): string {
  const { mode, speed, aperture, iso, compensation } = settings;
  const { seconds, aperture: used, meter } = expose(settings, ev);
  if (seconds === "bulb") return "B: the shutter stays open until you press again";
  if (typeof speed === "string") return `${speed}: always 1/100 s, the meter is off`;
  if (mode === "M") {
    const off = stopsFor(seconds, used, ev, iso, 1) - compensation;
    const size = Math.abs(off);
    if (size < 0.3) return "Matches the meter";
    const stops = Math.max(0.5, Math.round(size * 2) / 2);
    return `${stops} stop${stops === 1 ? "" : "s"} ${off > 0 ? "brighter" : "darker"} than the meter suggests`;
  }
  if (mode === "A") {
    if (meter.light === "over") return "Too bright: choose a higher f-number";
    return `The camera sets ${speedLabel(seconds)}`;
  }
  if (typeof meter.light === "string") return `Past the lens's range, so the speed becomes ${speedLabel(seconds)}`;
  return aperture === SMALLEST ? `The camera sets ${apertureLabel(used)}` : `Turn the aperture to the green ${SMALLEST} to see the scale`;
}

/** Stops above or below a normal exposure on film of this speed. */
export const stopsFor = (seconds: number, aperture: number, ev: number, filmIso: number, slowdown: number) => {
  // Film grows less sensitive in very long exposures.
  const useful = seconds > 1 ? seconds ** (1 / slowdown) : seconds;
  return Math.log2((useful * 2 ** ev * (filmIso / 100)) / aperture ** 2);
};

/** Width of the blur on film, in cm, for a 50 mm lens focused at `focus` metres. */
export function blurOnFilm(subject: number, focus: number, aperture: number) {
  const f = 0.05;
  const side = (d: number) => (Number.isFinite(d) ? f / (d - f) : 0);
  return Math.abs(side(subject) - side(focus)) * (f / aperture) * 100;
}

/** Width of the smear on film, in cm, from holding a 50 mm lens by hand.
    An estimate: just invisible at 1/60 s, then growing more slowly than the time, as hands sway back and forth. */
export const shakeOnFilm = (seconds: number) => Math.min(0.12, 0.003 * (seconds * 60) ** 0.75);
/** Slow enough for the smear to show in the photo. */
export const shakes = (seconds: number) => seconds > 1 / 20;

/** Light at the middle of the frame counts most, as in the real meter. */
export function centreWeighted(luminance: (x: number, y: number) => number) {
  let [sum, total] = [0, 0];
  for (let y = 0; y < 40; y++) for (let x = 0; x < 60; x++) {
    const [u, v] = [(x + 0.5) / 60, (y + 0.5) / 40];
    const weight = 0.25 + Math.exp(-(((u - 0.5) / 0.24) ** 2) - ((v - 0.5) / 0.3) ** 2);
    sum += weight * luminance(u, v);
    total += weight;
  }
  return sum / total;
}

/** The camera's own number when a value is within a hair of it, such as 5.6 for 5.66. */
const near = (value: number, marks: readonly number[]) => marks.find(mark => Math.abs(Math.log2(value / mark)) < 0.1) ?? value;

export const speedLabel = (seconds: number | "bulb") => {
  if (seconds === "bulb") return "B";
  if (seconds >= 0.7) return `${+seconds.toFixed(1)} s`;
  const part = near(1 / seconds, [2, 4, 8, 15, 30, 60, 100, 125, 250, 500, 1000]);
  return `1/${part < 10 ? +part.toFixed(1) : Math.round(part)} s`;
};
export const apertureLabel = (aperture: number) => `f/${+near(aperture, [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22]).toFixed(1)}`;