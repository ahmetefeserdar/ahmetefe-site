import type { Photo } from "./photos";

export function archiveStats(frames: readonly Photo[]) {
  function tally(field: "camera" | "location" | "focalLength") {
    const counts = new Map<string, number>();
    for (const photo of frames) {
      const name = photo[field];
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return Array.from(counts).sort((a, b) => b[1] - a[1]);
  }

  return [
    { name: "Cameras", counts: tally("camera") },
    { name: "Focal lengths", counts: tally("focalLength") },
    { name: "Locations", counts: tally("location") },
  ];
}
