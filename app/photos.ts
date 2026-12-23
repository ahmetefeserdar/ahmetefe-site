import type { Place } from "./photoPlaces";

export type Photo = {
  id: number;
  src: string;
  fullSrc?: string;
  alt: string;
  width: number;
  height: number;
  lens?: string;
  collection: string;
  film?: FilmRoll;
  aperture?: string;
  shutter?: string;
  iso?: number;
  focalLength: string;
  captured: string;
  camera: string;
  location: string;
};

export type FilmRoll = {
  id: string;
  stock: string;
  format: string;
  title: string;
  note: string;
};

// One record per physical cartridge. Share it across shoots, even on different days.
const gold01: FilmRoll = {
  id: "01",
  stock: "Kodak Gold 200",
  format: "35mm",
  title: "Winterthur on film",
  note: "My first roll starts with cyclists under yellow trees and ends with a musician under a street lamp.",
};

const firstRoll = {
  collection: "30-oct-2026",
  camera: "Minolta XD",
  lens: "Minolta MD 50mm f/1.4",
  film: gold01,
  focalLength: "50mm",
  captured: "30 Oct 2026",
  location: "Winterthur, Switzerland",
};

const zurichEvening = {
  collection: "25-nov-2026",
  camera: "Sony A7C",
  lens: "Sony FE 20–70mm F4 G",
  captured: "25 Nov 2026",
  location: "Zürich, Switzerland",
};

const frames: Photo[] = [
  { id: 1, src: "/photography/01.webp", alt: "An autumn valley unfolding beneath the Jungfrau massif", width: 1650, height: 2200, aperture: "ƒ/2.2", shutter: "1/110", iso: 40, focalLength: "14mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 2, src: "/photography/02.webp", alt: "Golden larches scattered across an alpine slope", width: 1650, height: 2200, aperture: "ƒ/1.8", shutter: "1/480", iso: 80, focalLength: "24mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 3, src: "/photography/03.webp", alt: "Mountain meadows and a village seen from above", width: 2200, height: 1650, aperture: "ƒ/1.8", shutter: "1/560", iso: 80, focalLength: "24mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 4, src: "/photography/04.webp", alt: "A blue crevasse cutting through snow and ice", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/3400", iso: 32, focalLength: "77mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 5, src: "/photography/05.webp", alt: "A bird crossing the high alpine sky", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/1200", iso: 32, focalLength: "77mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 6, src: "/photography/06.webp", alt: "An alpine chough balanced on a cable", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/1500", iso: 32, focalLength: "77mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 7, src: "/photography/07.webp", alt: "A black bird resting above the snow line", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/1250", iso: 32, focalLength: "77mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 8, src: "/photography/08.webp", alt: "Glacial ice gathered between dark rock faces", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/3400", iso: 32, focalLength: "77mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 9, src: "/photography/09.webp", alt: "Wind-shaped snow climbing toward distant peaks", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/3500", iso: 25, focalLength: "77mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 10, src: "/photography/10.webp", alt: "A mountain hut set against a wall of ice", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/1800", iso: 32, focalLength: "77mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 11, src: "/photography/11.webp", alt: "A jagged summit beneath fast-moving cloud", width: 1704, height: 2200, aperture: "ƒ/2.2", shutter: "1/8400", iso: 40, focalLength: "14mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 12, src: "/photography/12.webp", alt: "The Sphinx observatory isolated on a snowy ridge", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/3000", iso: 32, focalLength: "77mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 13, src: "/photography/13.webp", alt: "Grindelwald gathered below a steep rock face", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/240", iso: 32, focalLength: "77mm", collection: "19-oct-2025", captured: "19 Oct 2025", camera: "iPhone 14 Pro Max", location: "Jungfrau, Switzerland" },
  { id: 14, src: "/photography/14.webp", alt: "Red geraniums catching late-afternoon light", width: 1650, height: 2200, aperture: "ƒ/1.8", shutter: "1/3700", iso: 64, focalLength: "24mm", collection: "20-sep-2025", captured: "20 Sep 2025", camera: "iPhone 14 Pro Max", location: "Stein am Rhein, Switzerland" },
  { id: 15, src: "/photography/15.webp", alt: "A yellow vintage Mercedes parked beside flowers", width: 1650, height: 2200, aperture: "ƒ/1.8", shutter: "1/2500", iso: 64, focalLength: "24mm", collection: "20-sep-2025", captured: "20 Sep 2025", camera: "iPhone 14 Pro Max", location: "Stein am Rhein, Switzerland" },
  { id: 16, src: "/photography/16.webp", alt: "A white facade framed by a dense green canopy", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/100", iso: 80, focalLength: "77mm", collection: "22-may-2025", captured: "22 May 2025", camera: "iPhone 14 Pro Max", location: "Zug, Switzerland" },
  { id: 17, src: "/photography/17.webp", alt: "Colorful old houses lining the edge of a lawn", width: 2200, height: 1650, aperture: "ƒ/2.8", shutter: "1/100", iso: 32, focalLength: "77mm", collection: "22-may-2025", captured: "22 May 2025", camera: "iPhone 14 Pro Max", location: "Zug, Switzerland" },
  { id: 18, src: "/photography/18.webp", alt: "A pale blue sports car in profile", width: 2200, height: 2200, aperture: "ƒ/1.8", shutter: "1/1250", iso: 64, focalLength: "24mm", collection: "22-may-2025", captured: "22 May 2025", camera: "iPhone 14 Pro Max", location: "Zug, Switzerland" },
  { id: 19, src: "/photography/19.webp", alt: "A purple allium aligned with an approaching bus", width: 1650, height: 2200, aperture: "ƒ/1.8", shutter: "1/125", iso: 64, focalLength: "24mm", collection: "22-may-2025", captured: "22 May 2025", camera: "iPhone 14 Pro Max", location: "Zug, Switzerland" },
  { id: 20, src: "/photography/20.webp", alt: "A corner house slowly overtaken by green vines", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/100", iso: 125, focalLength: "77mm", collection: "22-may-2025", captured: "22 May 2025", camera: "iPhone 14 Pro Max", location: "Zug, Switzerland" },
  { id: 21, src: "/photography/21.webp", alt: "An SBB station sign seen through leaves", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/100", iso: 80, focalLength: "77mm", collection: "22-may-2025", captured: "22 May 2025", camera: "iPhone 14 Pro Max", location: "Zug, Switzerland" },
  { id: 22, src: "/photography/22.webp", alt: "Railway lettering layered behind green branches", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/100", iso: 80, focalLength: "77mm", collection: "22-may-2025", captured: "22 May 2025", camera: "iPhone 14 Pro Max", location: "Zug, Switzerland" },
  { id: 23, src: "/photography/23.webp", alt: "The Bosphorus suspension bridge crossing a blue sky", width: 2200, height: 2200, aperture: "ƒ/2.8", shutter: "1/900", iso: 32, focalLength: "77mm", collection: "05-jun-2025", captured: "05 Jun 2025", camera: "iPhone 14 Pro Max", location: "Istanbul, Türkiye" },
  { id: 24, src: "/photography/24.webp", alt: "Looking upward along a Bosphorus bridge tower", width: 1650, height: 2200, aperture: "ƒ/1.8", shutter: "1/3000", iso: 64, focalLength: "24mm", collection: "05-jun-2025", captured: "05 Jun 2025", camera: "iPhone 14 Pro Max", location: "Istanbul, Türkiye" },
  { id: 25, src: "/photography/25.webp", alt: "A weathered stone figure beneath a pale winter sky", width: 1467, height: 2200, aperture: "ƒ/10", shutter: "1/20", iso: 1600, focalLength: "60mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 26, src: "/photography/26.webp", alt: "A red train waiting beneath the station wires", width: 2200, height: 1467, aperture: "ƒ/10", shutter: "1/40", iso: 1600, focalLength: "60mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 27, src: "/photography/27.webp", alt: "A rounded corner facade illuminated at dusk", width: 1467, height: 2200, aperture: "ƒ/10", shutter: "1/25", iso: 1600, focalLength: "42mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 28, src: "/photography/28.webp", alt: "Red typography cutting across a modern facade", width: 2200, height: 1467, aperture: "ƒ/13", shutter: "1/13", iso: 640, focalLength: "60mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 29, src: "/photography/29.webp", alt: "A Santa figure above a Christmas-market stall", width: 1467, height: 2200, aperture: "ƒ/5.6", shutter: "1/60", iso: 800, focalLength: "60mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 30, src: "/photography/30.webp", alt: "A miniature sleigh surrounded by market lights", width: 1467, height: 2200, aperture: "ƒ/5.6", shutter: "1/60", iso: 2500, focalLength: "60mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 31, src: "/photography/31.webp", alt: "A glass ornament reflecting the Christmas market", width: 1467, height: 2200, aperture: "ƒ/5", shutter: "1/40", iso: 1600, focalLength: "35mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 32, src: "/photography/32.webp", alt: "Stained-glass lamps glowing above a market stall", width: 1467, height: 2200, aperture: "ƒ/6.3", shutter: "1/25", iso: 250, focalLength: "35mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 33, src: "/photography/33.webp", alt: "A painted carousel roof against the blue hour", width: 1467, height: 2200, aperture: "ƒ/7.1", shutter: "1/40", iso: 640, focalLength: "59mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 34, src: "/photography/34.webp", alt: "A wooden market roof crowned with a bright star", width: 1467, height: 2200, aperture: "ƒ/5", shutter: "1/40", iso: 320, focalLength: "36mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 35, src: "/photography/35.webp", alt: "A town clock threaded between hanging stars", width: 1479, height: 2200, aperture: "ƒ/5.6", shutter: "1/60", iso: 1600, focalLength: "60mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 36, src: "/photography/36.webp", alt: "A confectioner clock beneath a deep blue sky", width: 1481, height: 2200, aperture: "ƒ/5.6", shutter: "1/60", iso: 1600, focalLength: "60mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 37, src: "/photography/37.webp", alt: "A blue elephant decoration inside a narrow passage", width: 1467, height: 2200, aperture: "ƒ/5.6", shutter: "1/60", iso: 5000, focalLength: "60mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 38, src: "/photography/38.webp", alt: "Narrow facades leaning into a cobalt sky", width: 2200, height: 1467, aperture: "ƒ/4", shutter: "1/30", iso: 1250, focalLength: "28mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 39, src: "/photography/39.webp", alt: "Star-shaped lights dissolving into soft bokeh", width: 1467, height: 2200, aperture: "ƒ/5.6", shutter: "1/60", iso: 1600, focalLength: "60mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 40, src: "/photography/40.webp", alt: "A station clock and star against the winter sky", width: 1467, height: 2200, aperture: "ƒ/5.6", shutter: "1/60", iso: 4000, focalLength: "60mm", collection: "02-dec-2025", captured: "02 Dec 2025", camera: "Sony A7C", location: "Winterthur, Switzerland" },
  { id: 41, src: "/photography/41.webp", alt: "Zürich spread beneath a low silver sky", width: 2200, height: 1467, aperture: "ƒ/5.6", shutter: "1/80", iso: 100, focalLength: "60mm", collection: "04-dec-2025", captured: "04 Dec 2025", camera: "Sony A7C", location: "Zürich, Switzerland" },
  { id: 42, src: "/photography/42.webp", alt: "Church spires layered between autumn branches", width: 1467, height: 2200, aperture: "ƒ/5.6", shutter: "1/160", iso: 100, focalLength: "60mm", collection: "04-dec-2025", captured: "04 Dec 2025", camera: "Sony A7C", location: "Zürich, Switzerland" },
  { id: 43, src: "/photography/43.webp", alt: "A turquoise church spire above the rooftops", width: 1467, height: 2200, aperture: "ƒ/5.6", shutter: "1/200", iso: 100, focalLength: "60mm", collection: "04-dec-2025", captured: "04 Dec 2025", camera: "Sony A7C", location: "Zürich, Switzerland" },
  { id: 44, src: "/photography/44.webp", alt: "The Predigerkirche spire framed by bare trees", width: 1467, height: 2200, aperture: "ƒ/5.6", shutter: "1/60", iso: 125, focalLength: "60mm", collection: "04-dec-2025", captured: "04 Dec 2025", camera: "Sony A7C", location: "Zürich, Switzerland" },
  { id: 45, src: "/photography/45.webp", alt: "A minaret drawn sharply against a cloudless sky", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/1000", iso: 32, focalLength: "77mm", collection: "28-may-2025", captured: "28 May 2025", camera: "iPhone 14 Pro Max", location: "Çamlıca, Istanbul" },
  { id: 46, src: "/photography/46.webp", alt: "Blue and gold geometry inside the mosque dome", width: 2200, height: 2200, aperture: "ƒ/1.8", shutter: "1/530", iso: 80, focalLength: "24mm", collection: "28-may-2025", captured: "28 May 2025", camera: "iPhone 14 Pro Max", location: "Çamlıca, Istanbul" },
  { id: 47, src: "/photography/47.webp", alt: "The mosque courtyard opening beneath scattered cloud", width: 2200, height: 2200, aperture: "ƒ/2.2", shutter: "1/1800", iso: 40, focalLength: "14mm", collection: "28-may-2025", captured: "28 May 2025", camera: "iPhone 14 Pro Max", location: "Çamlıca, Istanbul" },
  { id: 48, src: "/photography/48.webp", alt: "Layered domes and stone lattice in afternoon light", width: 2200, height: 2200, aperture: "ƒ/1.8", shutter: "1/4200", iso: 64, focalLength: "24mm", collection: "28-may-2025", captured: "28 May 2025", camera: "iPhone 14 Pro Max", location: "Çamlıca, Istanbul" },
  { id: 49, src: "/photography/49.webp", alt: "A centered view of the grand Çamlıca dome", width: 1650, height: 2200, aperture: "ƒ/2.8", shutter: "1/850", iso: 32, focalLength: "77mm", collection: "28-may-2025", captured: "28 May 2025", camera: "iPhone 14 Pro Max", location: "Çamlıca, Istanbul" },
  { id: 50, src: "/photography/50.webp", alt: "A cyclist rides along a leaf-covered path beneath yellow trees.", width: 2100, height: 1400, ...firstRoll },
  { id: 51, src: "/photography/51.webp", alt: "Yellow leaves frame a wooden door beneath a wrought-iron balcony.", width: 1400, height: 2100, ...firstRoll },
  { id: 52, src: "/photography/52.webp", alt: "A cyclist in a rust-coloured coat rides past a blurred stone façade.", width: 2100, height: 1400, ...firstRoll },
  { id: 53, src: "/photography/53.webp", alt: "Street lamps light a tree-lined shopping street at dusk.", width: 2100, height: 1400, ...firstRoll },
  { id: 54, src: "/photography/54.webp", alt: "Bicycles stand beside outdoor tables at a brightly lit café.", width: 2100, height: 1400, ...firstRoll },
  { id: 55, src: "/photography/55.webp", alt: "A customer in pink waits at the lit window of a chestnut cart.", width: 2100, height: 1400, ...firstRoll },
  { id: 56, src: "/photography/56.webp", alt: "Strings of lights hang over a crowd beneath a wide canopy.", width: 2026, height: 976, ...firstRoll },
  { id: 57, src: "/photography/57.webp", alt: "A musician stands beneath a street lamp beside a stone arch.", width: 1400, height: 2100, ...firstRoll },
  { id: 58, src: "/photography/58.webp", alt: "A red tram crosses an intersection beneath a web of overhead wires.", width: 4000, height: 6000, ...zurichEvening, focalLength: "70mm", aperture: "ƒ/4", shutter: "1/80", iso: 125 },
  { id: 59, src: "/photography/59.webp", alt: "Out-of-focus padlocks frame a clock tower across the river.", width: 6000, height: 4000, ...zurichEvening, focalLength: "70mm", aperture: "ƒ/4", shutter: "1/160", iso: 320 },
  { id: 60, src: "/photography/60.webp", alt: "A white gull perches on a railing above the dark river.", width: 6000, height: 4000, ...zurichEvening, focalLength: "70mm", aperture: "ƒ/4", shutter: "1/160", iso: 800 },
  { id: 61, src: "/photography/61.webp", alt: "A white swan and its reflection float among ripples of reflected light.", width: 4000, height: 6000, ...zurichEvening, focalLength: "70mm", aperture: "ƒ/4", shutter: "1/160", iso: 1250 },
  { id: 62, src: "/photography/62.webp", alt: "An orange roadworks sign stands in front of a worker in fluorescent yellow.", width: 4000, height: 6000, ...zurichEvening, focalLength: "56mm", aperture: "ƒ/4", shutter: "1/160", iso: 1000 },
  { id: 63, src: "/photography/63.webp", alt: "A clock tower appears through a dark opening below rows of golden lights.", width: 4000, height: 6000, ...zurichEvening, focalLength: "70mm", aperture: "ƒ/4", shutter: "1/160", iso: 800 },
  { id: 64, src: "/photography/64.webp", alt: "Water arcs from a fountain sculpture in front of a glowing red tram.", width: 4000, height: 6000, ...zurichEvening, focalLength: "70mm", aperture: "ƒ/4", shutter: "1/160", iso: 3200 },
  { id: 65, src: "/photography/65.webp", alt: "A person raises a phone toward the illuminated windows of a red tram.", width: 4000, height: 6000, ...zurichEvening, focalLength: "70mm", aperture: "ƒ/4", shutter: "1/160", iso: 2000 },
  { id: 66, src: "/photography/66.webp", alt: "A tall glowing candle rises above market stalls behind bare branches.", width: 4000, height: 6000, ...zurichEvening, focalLength: "70mm", aperture: "ƒ/4", shutter: "1/160", iso: 1600 },
  { id: 67, src: "/photography/67.webp", alt: "Dark fir branches frame the soft golden lights of a Christmas tree.", width: 4000, height: 6000, ...zurichEvening, focalLength: "54mm", aperture: "ƒ/4", shutter: "1/160", iso: 2000 },
  { id: 68, src: "/photography/68.webp", alt: "A child reaches up to the counter of a yellow market stall.", width: 4000, height: 6000, ...zurichEvening, focalLength: "70mm", aperture: "ƒ/4", shutter: "1/160", iso: 2500 },
  { id: 69, src: "/photography/69.webp", alt: "People gather in silhouette below the illuminated opera house.", width: 4000, height: 5000, ...zurichEvening, focalLength: "70mm", aperture: "ƒ/4", shutter: "1/160", iso: 2500 },
];

export const photos = frames
  .filter((photo) => photo.id !== 22)
  .map((photo, index) => ({
    ...photo,
    id: index + 1,
    src: photo.src.replace("/photography/", "/frames/"),
    fullSrc: `/frames/view/${String(photo.id).padStart(2, "0")}.webp`,
  }));

// Lead the digital collection with the Zürich walk in capture order.
export const digitalPhotos = [
  ...photos.filter(photo => photo.collection === zurichEvening.collection && !photo.film),
  ...photos.filter(photo => photo.collection !== zurichEvening.collection && !photo.film),
];

// Keep the same sequence when visitors expand the gallery or step through the viewer.
const featuredFrames = [1, 12, 51, 17, 40, 22, 26, 52, 30, 43, 63, 48];
export const orderedPhotos = [
  ...featuredFrames.map(id => photos[id - 1]),
  ...photos.filter(photo => !featuredFrames.includes(photo.id)),
];

// Use the source filenames, since gallery display numbers can change.
export const profileFrames = ["01", "12", "27", "36", "44", "49", "51", "57", "61", "64"];

// These legacy date-shaped IDs are permanent links. New trips can use any unique slug.
const shoots: { id: string; place: Place; cover: number; title: string; note: string }[] = [
  { id: "25-nov-2026", place: "zurich", cover: 64, title: "Zürich after dark",
    note: "Red trams, reflections on the water and the lights outside the opera house." },
  { id: "30-oct-2026", place: "winterthur", cover: 50, title: "Winterthur on film",
    note: "My first roll starts with cyclists under yellow trees and ends with a musician under a street lamp." },
  { id: "04-dec-2025", place: "zurich", cover: 41, title: "Above Zürich",
    note: "Four views across the rooftops, with church spires between the branches." },
  { id: "02-dec-2025", place: "winterthur", cover: 33, title: "Winterthur at blue hour",
    note: "From the railway station to the Christmas market as the last daylight fades." },
  { id: "19-oct-2025", place: "jungfrau", cover: 12, title: "Up to Jungfrau",
    note: "A climb in colour, from golden larches in the valley to blue ice and snow." },
  { id: "20-sep-2025", place: "stein", cover: 15, title: "Stein am Rhein",
    note: "A pair of studies in red and yellow, with geraniums and a vintage Mercedes." },
  { id: "05-jun-2025", place: "bridge", cover: 23, title: "Across the Bosphorus",
    note: "Two angles on the bridge, following the cables up into the sky." },
  { id: "28-may-2025", place: "camlica", cover: 48, title: "Çamlıca, Istanbul",
    note: "The mosque in afternoon light, from the curve of the domes to the patterns inside." },
  { id: "22-may-2025", place: "zug", cover: 17, title: "Spring in Zug",
    note: "Green leaves frame the streets, houses and railway signs of Zug." },
];


function captureTime(photo: Photo) {
  const [day, month, year] = photo.captured.split(" ");
  const m = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ").indexOf(month);
  if (m < 0 || !day || !year) throw new Error("Invalid capture date: " + photo.captured);
  return Date.UTC(Number(year), m, Number(day));
}

function describe(frames: Photo[]) {
  const sorted = [...frames].sort((a, b) => captureTime(a) - captureTime(b));
  const first = sorted[0].captured;
  const last = sorted[sorted.length - 1].captured;
  const unique = (field: "location" | "camera" | "lens") =>
    Array.from(new Set(sorted.map(photo => photo[field]).filter(Boolean))).join(" · ");
  return {
    date: first === last ? first : first + " – " + last,
    locations: unique("location"),
    equipment: [unique("camera"), unique("lens")].filter(Boolean).join(" · "),
    lastShot: captureTime(sorted[sorted.length - 1]),
  };
}

export function buildArchive(entries: Photo[]) {
  const trips = new Map<string, Photo[]>();
  const rollsById = new Map<string, Photo[]>();
  for (const photo of entries) {
    if (!trips.has(photo.collection)) trips.set(photo.collection, []);
    trips.get(photo.collection)!.push(photo);
    if (!photo.film) continue;
    const id = photo.film.id;
    const roll = rollsById.get(id);
    if (!roll) rollsById.set(id, [photo]);
    else {
      const film = roll[0].film!;
      if (film.stock !== photo.film.stock || film.format !== photo.film.format) {
        throw new Error("Conflicting film metadata on roll " + id);
      }
      roll.push(photo);
    }
  }

  const collections = Array.from(trips, ([id, frames]) => {
    const shoot = shoots.find(item => item.id === id);
    const cover = frames.find(photo => photo.src === `/frames/${shoot?.cover}.webp`) ?? frames[0];
    const film = cover.film;
    const roll = film && frames.every(p => p.film?.id === film.id) ? film.id : undefined;
    return {
      id, frames, cover, roll, place: shoot?.place, ...describe(frames),
      title: shoot?.title ?? cover.location,
      note: shoot?.note ?? "",
    };
  }).sort((a, b) => b.lastShot - a.lastShot);

  const rolls = Array.from(rollsById, ([id, frames]) => {
    frames.sort((a, b) => captureTime(a) - captureTime(b));
    const cover = frames[0];
    const film = cover.film!;
    return {
      id, roll: id, frames, cover, ...describe(frames),
      title: film.title, note: film.note, stock: film.stock, format: film.format,
    };
  }).sort((a, b) => b.lastShot - a.lastShot || b.id.localeCompare(a.id));

  return { collections, rolls };
}

export const { collections, rolls } = buildArchive(photos);
