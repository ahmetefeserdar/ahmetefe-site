import assert from "node:assert/strict";
import test from "node:test";
import { blurOnFilm, shakeOnFilm, advice, expose, litMark, litMarks, SPEED_SCALE, APERTURE_SCALE, stopsFor, type Settings } from "../../app/minolta-xd/viewer/exposure.ts";

const base: Settings = { mode: "A", speed: 125, aperture: 8, iso: 100, compensation: 0 };
const near = (a: number, b: number, off = 0.02) => assert.ok(Math.abs(Math.log2(a / b)) < off, `${a} is not ${b}`);

test("A picks the speed for the aperture", () => {
  // EV 13 at f/8 is 1/125 s.
  const shot = expose(base, 13);
  near(shot.seconds as number, 1 / 128);
  assert.equal(SPEED_SCALE[litMark(shot.meter)], 125);
});

test("S picks the aperture when the ring is on the green number", () => {
  const shot = expose({ ...base, mode: "S", aperture: 22 }, 13);
  near(shot.aperture, 8);
  assert.equal(shot.seconds, 1 / 128);
  assert.equal(APERTURE_SCALE[litMark(shot.meter)], 8);
});

test("S changes the speed when no aperture is enough", () => {
  const dark = expose({ ...base, mode: "S", aperture: 22, speed: 1000 }, 5);
  assert.equal(dark.meter.light, "under");
  near(dark.aperture, Math.SQRT2);
  near(dark.seconds as number, 2 / 32);
  const bright = expose({ ...base, mode: "S", aperture: 22, speed: 30 }, 16);
  assert.equal(bright.meter.light, "over");
  assert.ok((bright.seconds as number) < 1 / 32);
});

test("S off the green number never lights a figure", () => {
  assert.equal(litMark(expose({ ...base, mode: "S", aperture: 11 }, 13).meter), -1);
});

test("M keeps what you set and shows what the meter would use", () => {
  const shot = expose({ ...base, mode: "M", speed: 1000 }, 13);
  assert.equal(shot.seconds, 1 / 1024);
  assert.equal(SPEED_SCALE[litMark(shot.meter)], 125);
  near(2 ** stopsFor(shot.seconds as number, shot.aperture, 13, 100, 1.3), 1 / 8);
});

test("adjustment and film speed move the exposure by whole stops", () => {
  near(expose({ ...base, compensation: 1 }, 13).seconds as number, 1 / 64);
  near(expose({ ...base, iso: 400 }, 13).seconds as number, 1 / 512);
});

test("O, B and X light the upper arrow in every mode", () => {
  for (const mode of ["M", "A", "S"] as const) for (const speed of ["O", "B", "X"] as const) {
    const shot = expose({ ...base, mode, speed }, 10);
    assert.equal(shot.meter.light, "over");
    assert.equal(shot.seconds, speed === "B" ? "bulb" : 1 / 100);
  }
});

test("every automatic exposure within range comes out normal", () => {
  for (const mode of ["A", "S"] as const) for (let ev = 4; ev <= 15; ev++) {
    const shot = expose({ ...base, mode, aperture: mode === "S" ? 22 : 5.6, speed: 60 }, ev);
    const stops = stopsFor(shot.seconds as number, shot.aperture, ev, 100, 1);
    assert.ok(Math.abs(stops) < 0.01, `${mode} at EV ${ev} is off by ${stops}`);
  }
});

test("blur falls to nothing in focus and grows with the aperture", () => {
  assert.equal(blurOnFilm(15, 15, 1.4), 0);
  assert.ok(blurOnFilm(Infinity, 3, 1.4) > blurOnFilm(Infinity, 3, 8) * 5);
});

test("hand shake is invisible at 1/60 s, shows at 1/2 s and is announced", () => {
  assert.ok(shakeOnFilm(1 / 60) <= 0.003);
  assert.ok(shakeOnFilm(1 / 2) > 0.02 && shakeOnFilm(1 / 2) < 0.05);
  assert.ok(shakeOnFilm(60) <= 0.12);
  assert.match(advice({ ...base, mode: "M", speed: 2 }, 13), /hands will blur/);
  assert.doesNotMatch(advice({ ...base, mode: "M", speed: 60 }, 13), /hands/);
});

test("two lights glow halfway between figures, one on a figure, none past the ends", () => {
  const at = (patch: Partial<Settings>, ev: number) => litMarks(expose({ ...base, ...patch }, ev).meter);
  assert.deepEqual(at({}, 13).map(i => SPEED_SCALE[i]), [125]);
  assert.deepEqual(at({ compensation: 0.5 }, 13).map(i => SPEED_SCALE[i]).sort((a, b) => a - b), [60, 125]);
  assert.deepEqual(at({ mode: "S", aperture: 22 }, 13).map(i => APERTURE_SCALE[i]), [8]);
  assert.deepEqual(at({ mode: "S", aperture: 22, compensation: 0.5 }, 13).map(i => APERTURE_SCALE[i]).sort((a, b) => a - b), [5.6, 8]);
  assert.deepEqual(at({}, 20), []);
  assert.deepEqual(at({ speed: "X" }, 13), []);
});

test("the hint agrees with the exposure", () => {
  assert.equal(advice({ ...base, mode: "M" }, 13), "Matches the meter");
  assert.equal(advice({ ...base, mode: "M", speed: 500 }, 13), "2 stops darker than the meter suggests");
  assert.equal(advice({ ...base, mode: "M", speed: 60, compensation: 1 }, 13), "Matches the meter");
  assert.equal(advice(base, 13), "The camera sets 1/125 s");
  assert.equal(advice({ ...base, mode: "S", aperture: 22 }, 13), "The camera sets f/8");
});
