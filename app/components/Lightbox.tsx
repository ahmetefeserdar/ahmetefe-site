"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import type { Photo } from "../data/photos";
import FilmStock from "./FilmStock";
import CopyLink from "./CopyLink";
import { RoundButton } from "./ArrowButton";
import styles from "./Lightbox.module.css";

type Props = {
  photo: Photo;
  position: number;
  total: number;
  onClose: () => void;
  onNavigate: (direction: number) => void;
};

type Point = { x: number; y: number };
const fit = { x: 0, y: 0, scale: 1 };
const origin = { x: 0, y: 0 };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

function animateFrame(image: HTMLImageElement | null | undefined, source: DOMRect | null, closing = false) {
  if (!source || !image || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const end = image.getBoundingClientRect();
  if (!end.width || !end.height) return;
  const dx = source.x + source.width / 2 - end.x - end.width / 2;
  const dy = source.y + source.height / 2 - end.y - end.height / 2;
  image.animate([
    { translate: `${dx}px ${dy}px`, scale: Math.max(source.width / end.width, source.height / end.height) },
    { translate: "0 0", scale: 1 }
  ], {
    duration: closing ? 200 : 270,
    direction: closing ? "reverse" : "normal",
    easing: "cubic-bezier(.2,.75,.3,1)",
  });
}

export default function Lightbox({ photo, position, total, onClose, onNavigate }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const source = useRef<DOMRect | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const swipe = useRef<Point | null>(null);
  const [details, setDetails] = useState(true);
  const [view, setView] = useState(fit);

  useLayoutEffect(() => {
    const trigger = document.activeElement;
    const modal = dialog.current!;
    source.current = trigger?.closest("button")?.querySelector("img")?.getBoundingClientRect() ?? null;
    const previous = document.body.style.overflow;
    modal.showModal();
    document.body.style.overflow = "hidden";
    animateFrame(stage.current?.querySelector("img"), source.current);
    const observer = new ResizeObserver(() => setView(fit));
    observer.observe(stage.current!);
    return () => {
      observer.disconnect();
      document.body.style.overflow = previous;
      modal.close();
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, []);

  function close() {
    const modal = dialog.current;
    if (!modal || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return onClose();
    if (modal.dataset.closing) return;
    modal.dataset.closing = "true";
    if (view.scale === 1) animateFrame(stage.current?.querySelector("img"), source.current, true);
    modal.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).onfinish = onClose;
  }

  function navigate(direction: number) {
    pointers.current.clear();
    swipe.current = null;
    setView(fit);
    onNavigate(direction);
  }

  // Points are relative to the stage centre. Anchor the same image pixel
  // under the fingers as their midpoint moves and their distance changes.
  function transform(factor: number, from = origin, to = from) {
    const { clientWidth: w, clientHeight: h } = stage.current!;
    const ratio = Math.min(w / photo.width, h / photo.height);
    setView(old => {
      const scale = Math.max(1, Math.min(4, old.scale * factor));
      if (scale === 1) return fit;
      function offset(axis: keyof Point, dimension: number, viewport: number) {
        const limit = Math.max(0, (dimension * ratio * scale - viewport) / 2);
        const value = to[axis] + (old[axis] - from[axis]) * scale / old.scale;
        return Math.max(-limit, Math.min(limit, value));
      }
      return { scale, x: offset("x", photo.width, w), y: offset("y", photo.height, h) };
    });
  }

  function point(event: React.MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || pointers.current.size >= 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const p = point(event);
    swipe.current = !pointers.current.size && view.scale === 1 ? p : null;
    pointers.current.set(event.pointerId, p);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const active = pointers.current;
    const previous = active.get(event.pointerId);
    if (!previous) return;
    const next = point(event);
    active.set(event.pointerId, next);
    const other = Array.from(active.values()).find(p => p !== next);
    if (other) {
      transform(distance(next, other) / Math.max(1, distance(previous, other)),
        midpoint(previous, other), midpoint(next, other));
    } else if (!swipe.current) transform(1, previous, next);
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(event.pointerId)) return;
    const first = swipe.current;
    swipe.current = null;
    if (!first || event.type !== "pointerup") return;
    const last = point(event);
    const dx = last.x - first.x;
    if (Math.abs(dx) > Math.max(50, Math.abs(last.y - first.y) * 1.5)) navigate(dx < 0 ? 1 : -1);
  }

  function keyboard(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.key.toLowerCase()) {
      case "arrowleft": navigate(-1); break;
      case "arrowright": navigate(1); break;
      case "+": case "=": transform(1.5); break;
      case "-": transform(1 / 1.5); break;
      case "0": setView(fit); break;
      case "i": setDetails(value => !value); break;
      default: return;
    }
    event.preventDefault();
  }

  return (
    <dialog ref={dialog} className={styles.viewer} aria-label="Photo viewer" onCancel={event => { event.preventDefault(); close(); }} onKeyDown={keyboard}>
      <div className={styles.bar}>
        <div>
          <RoundButton arrow="left" onClick={() => navigate(-1)} label="Previous photograph" shortcut="ArrowLeft" />
          <span aria-live="polite">{position} / {total}</span>
          <RoundButton arrow="right" onClick={() => navigate(1)} label="Next photograph" shortcut="ArrowRight" />
        </div>
        <div>
          <button className={styles.toggle} aria-controls="photo-details" aria-expanded={details} aria-keyshortcuts="I"
            onClick={() => setDetails(!details)}>{details ? "Hide details" : "Show details"}</button>
          <button aria-label="Close photograph" onClick={close}>×</button>
        </div>
      </div>
      <div className={styles.content}>
        <div className={styles.stage} ref={stage} data-zoomed={view.scale > 1}
          onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
          onLostPointerCapture={end} onDoubleClick={e => transform(view.scale > 1 ? 0 : 2, point(e))}>
          <div key={photo.id} className={styles.frame}>
            <Image src={photo.fullSrc ?? photo.src} alt={photo.alt} fill unoptimized loading="eager"
              fetchPriority="high" draggable={false} onLoad={e => e.currentTarget.dataset.loaded = "true"}
              style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }} />
          </div>
        </div>
        <div id="photo-details" className={styles.details} hidden={!details}>
          <small>{photo.captured}</small>
          <h2>{photo.location}</h2>
          <p>{photo.alt}</p>
          {photo.film && <FilmStock stock={photo.film.stock} />}
          <strong>{photo.camera}</strong>
          {photo.lens && <p>{photo.lens}</p>}
          <dl>
            {photo.film && <>
              <div><dt>Film</dt><dd>{photo.film.stock}</dd></div>
              <div><dt>Format</dt><dd>{photo.film.format}</dd></div>
            </>}
            <div><dt>Focal length</dt><dd>{photo.focalLength}</dd></div>
            {photo.aperture != null && <div><dt>Aperture</dt><dd>{photo.aperture}</dd></div>}
            {photo.shutter != null && <div><dt>Shutter</dt><dd>{photo.shutter}s</dd></div>}
            {photo.iso != null && <div><dt>ISO</dt><dd>{photo.iso}</dd></div>}
          </dl>
        </div>
      </div>
      <div className={styles.bar}>
        <div><small className={styles.credit}>© Ahmet Efe Serdar</small><CopyLink key={photo.src} className={`${styles.toggle} ${styles.copy}`} /></div>
        <div>
          <button aria-label="Zoom out" onClick={() => transform(1 / 1.5)} disabled={view.scale === 1}>−</button>
          <button className={styles.reset} aria-label="Reset zoom" onClick={() => setView(fit)}>{Math.round(view.scale * 100)}%</button>
          <button aria-label="Zoom in" onClick={() => transform(1.5)} disabled={view.scale === 4}>+</button>
        </div>
      </div>
    </dialog>
  );
}
