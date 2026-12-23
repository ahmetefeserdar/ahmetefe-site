import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { DISTANCES, FILM_SPEEDS, blurOnFilm, expose } from "../../app/minolta-xd/viewer/exposure.ts";
import { FILMS, SCENES } from "../../app/minolta-xd/viewer/film.ts";

test("every film and scene has its own name, and the camera can be set to every film", () => {
  for (const list of [FILMS, SCENES]) assert.equal(new Set(list.map(item => item.id)).size, list.length);
  for (const film of FILMS) {
    assert.ok(FILM_SPEEDS.includes(film.iso), film.name);
    assert.ok(film.label.endsWith(String(film.iso)), film.label);
  }
});

test("every photo and its small copy are there, without camera data or location", () => {
  for (const scene of SCENES) for (const url of [scene.src, scene.small]) {
    const file = fileURLToPath(url);
    assert.ok(existsSync(file), file);
    assert.ok(!readFileSync(file).subarray(0, 4096).includes("Exif"), `${file} carries camera data`);
  }
});

test("every scene can be brought into focus", () => {
  for (const scene of SCENES) {
    const best = Math.min(...DISTANCES.map(focus => blurOnFilm(scene.distance, focus, 5.6)));
    assert.ok(best < 0.005, `${scene.name}: ${best} cm`);
  }
});

test("every scene can be exposed well on some film, and every film in some scene", () => {
  const fits = (iso: number, ev: number) => [1.4, 5.6, 16].some(aperture => typeof expose({ mode: "A", speed: 125, aperture, iso, compensation: 0 }, ev).meter.light === "number");
  for (const scene of SCENES) assert.ok(FILMS.some(film => fits(film.iso, scene.ev)), scene.name);
  for (const film of FILMS) assert.ok(SCENES.some(scene => fits(film.iso, scene.ev)), film.name);
});
