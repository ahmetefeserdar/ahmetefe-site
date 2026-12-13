// Bounds match the equirectangular Natural Earth extracts in public/.
export const maps = {
  Switzerland: { src: "/switzerland.svg", west: 6.98, south: 46.32, east: 10.12, north: 47.98 },
  Istanbul: { src: "/istanbul.svg", west: 28.947, south: 40.991, east: 29.149, north: 41.109 },
};

// Public town or landmark centres, never individual frame GPS data.
// Reference a place from each shoot in photos.ts. Reuse it for return visits.
export const photoPlaces = {
  zurich: { name: "Zürich", map: "Switzerland", lat: 47.377, lon: 8.542, side: "left" },
  winterthur: { name: "Winterthur", map: "Switzerland", lat: 47.499, lon: 8.724, side: "right" },
  stein: { name: "Stein am Rhein", map: "Switzerland", lat: 47.66, lon: 8.859, side: "left" },
  zug: { name: "Zug", map: "Switzerland", lat: 47.167, lon: 8.516, side: "right" },
  jungfrau: { name: "Jungfraujoch", map: "Switzerland", lat: 46.548, lon: 7.985, side: "right" },
  bridge: { name: "Bosphorus Bridge", map: "Istanbul", lat: 41.045, lon: 29.034, side: "left" },
  camlica: { name: "Çamlıca Mosque", map: "Istanbul", lat: 41.034, lon: 29.071, side: "right" },
} as const;

export type Place = keyof typeof photoPlaces;

export function project(place: typeof photoPlaces[Place]) {
  const { west, south, east, north } = maps[place.map];
  return {
    left: (place.lon - west) / (east - west) * 100,
    top: (north - place.lat) / (north - south) * 100,
  };
}
