import Image from "next/image";
import { useState } from "react";
import { collections } from "../data/photos";
import { maps, photoPlaces, project, type Place } from "../data/photoPlaces";
import frameLoader from "../lib/frame-loader";
import styles from "./Gallery.module.css";

const stops = (Object.keys(photoPlaces) as Place[]).filter(key =>
  collections.some(entry => entry.place === key));
const regions = [...new Set(stops.map(key => photoPlaces[key].map))];

type Props = {
  active: Place | null;
  select: (key: Place | null) => void;
  open: (shoot: typeof collections[number]) => void;
};

export function PhotoMap({ active, select, open }: Props) {
  const [region, setRegion] = useState(active ? photoPlaces[active].map : regions[0]);
  const [hover, setHover] = useState<Place | null>(null);
  const [focus, setFocus] = useState<Place | null>(null);
  const target = hover ?? focus ?? active;
  const locations = stops.filter(key => photoPlaces[key].map === region);
  const zoom = target ? 2.4 : 1;
  const center = target ? project(photoPlaces[target]) : { left: 50, top: 50 };
  const offset = (value: number) => Math.min(0, Math.max(100 - 100 * zoom, 50 - zoom * value));
  const x = offset(center.left);
  const y = offset(center.top);

  function reset(next = region) {
    setRegion(next);
    select(null);
    setHover(null);
    setFocus(null);
  }

  return (
    <div className={styles.atlas}>
      <div>
        <div className={styles.regions}>
          <div className="pill-switch" role="group" aria-label="Map region">
            {regions.map(name => (
              <button key={name} type="button" aria-pressed={region === name}
                onClick={() => reset(name)}>{name}</button>
            ))}
          </div>
          <button className="pill-chip" type="button" disabled={!active} onClick={() => reset()}>Reset view</button>
        </div>
        <div key={region} className={styles.map} role="group" aria-label={region + " photo locations"}>
          <div className={styles.land} style={{ backgroundImage: "url(" + maps[region].src + ")",
            transform: `translate(${x}%, ${y}%) scale(${zoom})` }} />
          {locations.map(key => {
            const stop = photoPlaces[key];
            const point = project(stop);
            const left = point.left * zoom + x;
            const top = point.top * zoom + y;
            return (
              <button key={key} type="button" aria-pressed={key === active}
                tabIndex={left < 2 || left > 98 || top < 3 || top > 97 ? -1 : 0}
                style={{ left: left + "%", top: top + "%" }} data-highlight={key === target}
                data-side={left > 66 ? "left" : left < 34 ? "right" : stop.side}
                onClick={() => select(active === key ? null : key)}>
                <span>{stop.name}</span>
              </button>
            );
          })}
        </div>
      </div>
      <section aria-label="Places" onPointerLeave={() => setHover(null)}>
        {locations.map(key => {
          const place = photoPlaces[key];
          const entries = collections.filter(entry => entry.place === key);
          return (
            <div key={key} data-highlight={target === key}
              onPointerEnter={event => { if (event.pointerType === "mouse") setHover(key); }}
              onFocus={event => { if (event.target.matches(":focus-visible")) setFocus(key); }}
              onBlur={() => setFocus(null)}>
              <button type="button" className={styles.place} aria-expanded={active === key}
                onClick={() => select(active === key ? null : key)}>
                <span>{place.name}</span>
                <small>{entries.length} {entries.length === 1 ? "collection" : "collections"}</small>
                <i aria-hidden="true">{active === key ? "−" : "+"}</i>
              </button>
              {active === key && (
                <div className={styles.visits}>
                  <small>Approx. {place.lat.toFixed(3)}° N · {place.lon.toFixed(3)}° E</small>
                  {entries.map(entry => (
                    <button key={entry.id} data-collection={entry.id} type="button" onClick={() => open(entry)}>
                      <Image src={entry.cover.src} alt="" loader={frameLoader} width={entry.cover.width}
                        height={entry.cover.height} sizes="120px" />
                      <span>{entry.title}</span>
                      <small>{entry.date} · {entry.frames.length} photos</small>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
