import { test } from "node:test";
import assert from "node:assert/strict";
import { photoPlaces, project } from "../../app/data/photoPlaces.ts";
import { buildArchive, photos, rolls } from "../../app/data/photos.ts";
import { archiveStats } from "../../app/data/archiveStats.ts";

test("physical cartridges and trips are independent of shooting dates", () => {
  const film = rolls.find(r => r.id === "01").cover;
  const later = { ...film, id: 101, captured: "02 Nov 2026", location: "Bern, Switzerland",
    collection: "bern", lens: "Second lens" };
  const second = { ...later, id: 102, film: { ...film.film, id: "02", title: "Second roll" } };
  const digital = { ...photos.find(p => !p.film), id: 103, captured: later.captured, collection: "bern" };
  const entries = [later, second, digital, film];
  const { collections, rolls: library } = buildArchive(entries);
  assert.equal(library.length, 2);
  const first = library.find(r => r.id === "01");
  assert.deepEqual(first.frames, [film, later]);
  assert.equal(first.date, "30 Oct 2026 – 02 Nov 2026");
  assert.match(first.locations, /Winterthur.*Bern/);
  assert.match(first.equipment, /Second lens/);
  assert.equal(library.find(r => r.id === "02").frames.length, 1);
  const trip = collections.find(c => c.id === "bern");
  assert.equal(trip.frames.length, 3);
  assert.equal(trip.roll, undefined);
  for (const group of archiveStats(entries)) {
    assert.equal(group.counts.reduce((sum, [, n]) => sum + n, 0), entries.length);
  }
  assert.throws(() => buildArchive([film, { ...later, film: { ...film.film, stock: "Different" } }]), /Conflicting/);
});

test("each collection has a pin inside its regional map", () => {
  for (const shoot of buildArchive(photos).collections) {
    const place = photoPlaces[shoot.place];
    assert.ok(place, shoot.title);
    for (const position of Object.values(project(place))) {
      assert.ok(position > 0 && position < 100, shoot.title);
    }
  }
});
