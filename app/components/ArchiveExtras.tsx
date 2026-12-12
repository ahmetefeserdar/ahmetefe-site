import { useState } from "react";
import { collections, type Photo } from "../photos";
import styles from "./Gallery.module.css";

// Regional overview only. No individual capture coordinates are exposed.
const regions = [
  { name: "Switzerland", x: 135, y: 132, matches: (p: Photo) => p.location.endsWith("Switzerland") },
  { name: "Istanbul", x: 258, y: 189, matches: (p: Photo) => p.location.includes("Istanbul") },
];

export function PhotoMap({ open }: { open: (shoot: typeof collections[number]) => void }) {
  const [region, setRegion] = useState(regions[0]);
  const entries = collections.filter(c => c.frames.some(region.matches));
  return (
    <div className={styles.atlas}>
      <div className={styles.map}>
        <svg viewBox="80 90 235 145" aria-hidden="true">
          <image href="/europe-map.svg" width="342" height="270" />
          <path d="M135 132 Q205 108 258 189" stroke="var(--accent-text)" strokeDasharray="2 3" fill="none" />
        </svg>
        {regions.map(area => (
          <button key={area.name} aria-pressed={area === region} type="button"
            style={{ left: (area.x - 80) / 235 * 100 + "%", top: (area.y - 90) / 145 * 100 + "%" }}
            onClick={() => setRegion(area)}>{area.name}</button>
        ))}
      </div>
      <section>
        <h3 aria-live="polite">{region.name} <small>{entries.length} collections</small></h3>
        {entries.map(entry => (
          <button key={entry.id} data-collection={entry.id} type="button" onClick={() => open(entry)}>
            {entry.title}<small>{entry.date} ↗</small>
          </button>
        ))}
      </section>
    </div>
  );
}
