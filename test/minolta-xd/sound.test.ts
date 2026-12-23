import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CLIPS, shotHits, windHits, type Clip } from "../../app/minolta-xd/viewer/sound.ts";
import { FIRST_CURTAIN, shotAt, shotLength } from "../../app/minolta-xd/viewer/timing.ts";

const RATE = 44100;

test("the two curtains land exactly one exposure apart at every speed", () => {
  for (const stop of [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]) {
    const open = 2 ** -stop;
    const [first, second] = shotHits(open).filter(hit => hit.clip.endsWith("Curtain")).map(hit => hit.at);
    assert.ok(Math.abs(second - first - open) < 1e-9);
  }
});

test("sound and picture agree on when the curtains and mirror land", () => {
  const open = 1 / 32;
  const hits = shotHits(open);
  const [first, second] = hits.filter(hit => hit.clip.endsWith("Curtain")).map(hit => hit.at);
  const just = 1e-6;
  assert.equal(shotAt(first + just, open).first, 1);
  assert.ok(shotAt(first - 0.001, open).first < 1);
  assert.equal(shotAt(second + just, open).second, 1);
  assert.ok(shotAt(second - 0.001, open).second < 1);
  assert.equal(shotAt(hits.find(hit => hit.clip === "mirrorUp")!.at + just, open).mirror, 1);
  assert.ok(Math.abs(hits.find(hit => hit.clip === "mirrorDown")!.at - shotLength(open)) < 1e-9);
});

test("while B is held the shutter stays open with the mirror up", () => {
  const { first, second, mirror } = shotAt(FIRST_CURTAIN + 60, Infinity);
  assert.deepEqual([first, second, mirror], [1, 0, 1]);
});

const file = readFileSync(new URL("../../app/minolta-xd/viewer/sounds/camera.wav", import.meta.url));
const sheet = Float32Array.from({ length: (file.length - 44) / 2 }, (_, i) => file.readInt16LE(44 + i * 2) / 32768);
const clips = {} as Record<Clip, Float32Array>;
let from = 0;
for (const [name, seconds] of Object.entries(CLIPS)) {
  const size = Math.round(seconds * RATE);
  clips[name as Clip] = sheet.subarray(from, (from += size));
}

test("the sound file holds exactly the clips listed, each starting and ending silent", () => {
  assert.equal(file.readUInt32LE(24), RATE);
  assert.ok(Math.abs(from - sheet.length) <= 1);
  for (const [name, data] of Object.entries(clips)) {
    assert.ok(Math.abs(data[0]) < 0.01 && Math.abs(data.at(-1)!) < 0.01, name);
    assert.ok(Math.max(...data.map(Math.abs)) > 0.05, name);
  }
});

test("clicks that overlap never distort", () => {
  for (const hits of [shotHits(1 / 1024), shotHits(1 / 512), shotHits(1 / 128), shotHits(1 / 16), windHits(0.55, 0.3)]) {
    const out = new Float32Array(RATE);
    for (const { clip, at } of hits) clips[clip].forEach((value, i) => { out[Math.round(at * RATE) + i] += value; });
    assert.ok(Math.max(...out.map(Math.abs)) < 0.98);
  }
});
