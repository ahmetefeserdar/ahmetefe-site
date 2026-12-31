"use client";

import Image from "next/image";
import { type CSSProperties, useRef, useState } from "react";
import { go, shootPath, useArchive } from "../lib/archiveLinks";
import type { Place } from "../data/photoPlaces";
import { PhotoMap } from "./ArchiveExtras";
import FilmStock from "./FilmStock";
import CopyLink from "./CopyLink";
import { collections, rolls, photos, digitalPhotos, orderedPhotos, type Photo } from "../data/photos";
import frameLoader from "../lib/frame-loader";
import ArrowButton from "./ArrowButton";
import styles from "./Gallery.module.css";

const views = ["Selected work", "Collections", "Film journal", "Map"] as const;
type View = typeof views[number];
type Shoot = typeof collections[number];
const routes = ["portfolio", "collections", "film", "map"];
const places = ["All places", "The Alps", "Swiss cities", "Istanbul",
  ...new Set(photos.map(photo => photo.location).filter(name => !name.includes("Istanbul") && !name.endsWith("Switzerland")))];
const media = ["All formats", "Digital", "Film"];

function matchesPlace(photo: Photo, place: string) {
  if (place === "All places") return true;
  if (place === "The Alps") return photo.location.includes("Jungfrau");
  if (place === "Istanbul") return photo.location.includes("Istanbul");
  if (place === "Swiss cities") return photo.location.endsWith("Switzerland") && !photo.location.includes("Jungfrau");
  return photo.location === place;
}

function matchesMedium(photo: Photo, medium: string) {
  return medium === "All formats" || (medium === "Film" ? !!photo.film : !photo.film);
}

function LayoutButton({ sheet, toggle }: { sheet: boolean; toggle: () => void }) {
  const label = sheet ? "Gallery view" : "Contact sheet";
  return (
    <button className={`pill-chip ${styles.layout}`} data-sheet={sheet} aria-label={label} title={label}
      type="button" onClick={toggle}>
      <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
        {sheet ? <path d="M1 2h6v14H1zM9 2h8v6H9zM9 10h8v6H9z" /> :
          Array.from({ length: 9 }, (_, i) => (
            <rect key={i} x={1 + (i % 3) * 6} y={1 + Math.floor(i / 3) * 6} width="4" height="4" rx=".6" />
          ))}
      </svg>
      <span>{label}</span>
    </button>
  );
}

// Allocate a row's available width in proportion to the image ratios.
// A short last row keeps the same scale as a row of portrait prints.
function printWidth(frames: Photo[], index: number, columns: number, gap: number) {
  const start = index - index % columns;
  const row = frames.slice(start, start + columns);
  const sum = row.reduce((total, frame) => total + frame.width / frame.height, 0);
  const fraction = frames[index].width / frames[index].height / Math.max(sum, columns * 0.66);
  return `calc((100% - ${gap * (columns - 1)}px) * ${fraction})`;
}

function RollLibrary() {
  return (
    <div className={styles.library}>
      {rolls.map(roll => (
        <button type="button" key={roll.id} onClick={() => go("roll/" + roll.id)}>
          <FilmStock stock={roll.stock} />
          <span>
            <small>Roll {roll.id} · {roll.stock} · {roll.format}</small>
            <strong>{roll.title}</strong>
            <small>{roll.date} · {roll.frames.length} photos</small>
            <span>{roll.locations}</span>
            <small>{roll.equipment}</small>
          </span>
          <span>{roll.note}</span>
        </button>
      ))}
    </div>
  );
}

type Props = { onOpen: (photo: Photo, sequence: Photo[], path: string) => void };

export default function Gallery({ onOpen }: Props) {
  const { path, journal, shoot } = useArchive();
  const map = path === "map";
  const view: View = journal ? "Film journal" : map ? "Map"
    : shoot || path === "collections" ? "Collections" : "Selected work";
  const gear = path.startsWith("gear/") ? orderedPhotos.flatMap(p => [p.camera, p.lens])
    .find(name => name && "gear/" + encodeURIComponent(name) === path) : undefined;
  const [pin, setPin] = useState<Place | null>(null);
  const [fromMap, setFromMap] = useState<string>();
  const [place, setPlace] = useState(places[0]);
  const [medium, setMedium] = useState(media[0]);
  const [expanded, setExpanded] = useState(false);
  const [sheet, setSheet] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  const index = (journal || view === "Collections") && !shoot;
  const selected = view === "Selected work" && !gear;
  const sequence = gear ? orderedPhotos.filter(p => p.camera === gear || p.lens === gear) : shoot?.frames ?? (medium === "Digital" ? digitalPhotos : orderedPhotos)
    .filter(photo => (medium !== "Film" || photo.film) && matchesPlace(photo, place));
  const photoPath = journal && shoot ? "roll/" + shoot.roll : selected ? "portfolio" : path;
  const displayed = expanded || shoot || gear ? sequence : sequence.slice(0, 12);

  function switchView(next: View) {
    go(routes[views.indexOf(next)]);
  }

  function openShoot(next: Shoot) {
    setFromMap(map ? next.id : undefined);
    go(shootPath(next));
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      document.getElementById("portfolio")?.scrollIntoView({ behavior: "instant" });
    });
  }

  function backToIndex() {
    go(shoot && fromMap === shoot.id ? "map" : "collections");
    const id = shoot?.id;
    requestAnimationFrame(() => {
      const cover = document.querySelector<HTMLButtonElement>(`#portfolio button[data-collection="${id}"]`);
      cover?.focus({ preventScroll: true });
      cover?.scrollIntoView({ block: "center", behavior: "instant" });
    });
  }

  return (
    <div id="portfolio" className={styles.archive}>
      <div className={styles.toolbar}>
        <div className={styles.views} role="group" aria-label="Photography">
          {views.map(name => (
            <button key={name} type="button" aria-pressed={view === name} onClick={() => switchView(name)}>{name}</button>
          ))}
        </div>
        {!index && !map && <LayoutButton sheet={sheet} toggle={() => setSheet(value => !value)} />}
      </div>
      {selected && (
        <div className={styles.filters}>
          <span className="pill-select"><select aria-label="Location" value={place} onChange={event => {
            setPlace(event.target.value);
            if (!photos.some(p => matchesMedium(p, medium) && matchesPlace(p, event.target.value))) setMedium(media[0]);
            setExpanded(false);
          }}>
            {places.map(value => <option key={value}>{value}</option>)}
          </select></span>
          <span className="pill-select"><select aria-label="Photographic medium" value={medium} onChange={event => {
            setMedium(event.target.value);
            if (!photos.some(p => matchesMedium(p, event.target.value) && matchesPlace(p, place))) setPlace(places[0]);
            setExpanded(false);
          }}>
            {media.map(value => <option key={value}>{value}</option>)}
          </select></span>
          <small aria-live="polite">{sequence.length} photos</small>
        </div>
      )}
      {gear && <div className={styles.gearFilter}><h3>{gear} <small>{sequence.length} photos</small></h3>
        <button className="pill-chip" type="button" onClick={() => go("portfolio")}>Clear filter <span aria-hidden="true">×</span></button></div>}
      {map ? <PhotoMap active={pin} select={setPin} open={openShoot} /> : index && journal ? (
        <RollLibrary />
      ) : index ? (
        <div className={styles.collections}>
          {collections.map(entry => (
            <button type="button" key={entry.id} data-collection={entry.id}
              onClick={() => openShoot(entry)}>
              <Image src={entry.cover.src} alt="" loader={frameLoader} width={entry.cover.width}
                height={entry.cover.height} sizes="(max-width: 600px) 92vw, (max-width: 900px) 44vw, 28vw" />
              <span>{entry.title}</span>
              <small>{entry.date} · {entry.frames.length} photos{entry.roll && ` · Roll ${entry.roll}`}</small>
            </button>
          ))}
        </div>
      ) : (
        <>
          {shoot && (
            <div className={styles.story} data-film={!!shoot.roll}>
              <div>
                {shoot.roll && shoot.cover.film && <FilmStock stock={shoot.cover.film.stock} />}
                {view === "Collections" && <div className={styles.back}><ArrowButton look="back" onClick={backToIndex}>{fromMap === shoot.id ? "Back to map" : "All collections"}</ArrowButton></div>}
                {journal && <div className={styles.rollNav}>
                  {rolls.length > 1 && <ArrowButton look="back" onClick={() => go("film")}>All rolls</ArrowButton>}
                  <small>Roll {shoot.roll}</small>
                </div>}
                <h3 ref={heading} tabIndex={-1}>{shoot.title}</h3>
                <small>{shoot.date} · {sequence.length} photos</small>
              </div>
              <div>
                {shoot.note && <p>{shoot.note}</p>}
                {shoot.roll && shoot.cover.film && <small>{shoot.locations}<br />{shoot.equipment}<br />{shoot.cover.film.stock} · {shoot.cover.film.format}</small>}
                <CopyLink className={`pill-chip ${styles.share}`} path={photoPath} />
              </div>
            </div>
          )}
          {sheet && shoot?.roll ? (
            <div className={styles.strip}>
              {displayed.map((photo, i) => (
                <button type="button" key={photo.id} onClick={() => onOpen(photo, sequence, photoPath)}
                  aria-label={`Open photograph ${i + 1}: ${photo.alt}`}>
                  <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height}
                    sizes="(max-width: 650px) 42vw, 22vw" loader={frameLoader} />
                  <small>{String(i + 1).padStart(2, "0")} · {photo.film?.stock}{journal && (shoot?.date !== photo.captured || shoot?.locations !== photo.location) && <><br />{photo.captured} · {photo.location}</>}</small>
                </button>
              ))}
            </div>
          ) : sheet ? (
              <div className="photo-grid contact-sheet">
                {displayed.map((photo) => (
                  <button className="photo-card" type="button" key={photo.id} onClick={() => onOpen(photo, sequence, photoPath)} aria-label={`Open frame ${photo.id}: ${photo.alt}`}>
                    <span>{String(photo.id).padStart(2, "0")}</span>
                    <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(max-width: 700px) 46vw, (max-width: 980px) 30vw, min(22vw, 330px)" loader={frameLoader} loading="lazy" draggable={false} />
                    <small className="photo-place">{photo.location}<span className="photo-date"> · {photo.captured}</span></small>
                    <small className="photo-exif"><b>{photo.focalLength}</b>{photo.film && <b>{photo.film.stock}</b>}{photo.aperture && <b>{photo.aperture}</b>}{photo.shutter && <b>{photo.shutter}s</b>}{photo.iso != null && <b>ISO {photo.iso}</b>}</small>
                    <small className="view-frame">View frame</small>
                  </button>
                ))}
              </div>
          ) : (
            <div className={styles.gallery}>
              {displayed.map((photo, i) => (
                <button type="button" className={styles.print} key={photo.id}
                  style={{
                    "--desktop": printWidth(displayed, i, 3, 22),
                    "--mobile": printWidth(displayed, i, 2, 12),
                  } as CSSProperties}
                  onClick={() => onOpen(photo, sequence, photoPath)} aria-label={`Open frame ${photo.id}: ${photo.alt}`}>
                  <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height}
                    sizes="(max-width: 850px) 55vw, min(45vw, 640px)" loader={frameLoader} draggable={false} />
                  {shoot ? <small>{String(i + 1).padStart(2, "0")}{journal && (shoot.date !== photo.captured || shoot.locations !== photo.location) && ` · ${photo.location} · ${photo.captured}`}</small> :
                    <span><em>{photo.location}</em><small>{photo.captured}</small></span>}
                </button>
              ))}
            </div>
          )}
          {selected && sequence.length > 12 && (
            <div className="gallery-expansion">
              <p>{displayed.length} of {sequence.length} photographs</p>
              <ArrowButton look="outline" arrow={expanded ? "up" : "down"} expanded={expanded} onClick={() => {
                setExpanded(!expanded);
                if (expanded) document.getElementById("portfolio")?.scrollIntoView({ behavior: "instant" });
              }}>{expanded ? "Back to selected frames" : `Show all ${sequence.length} photographs`}</ArrowButton>
            </div>
          )}
        </>
      )}
    </div>
  );
}
