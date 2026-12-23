"use client";

import { CameraControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import * as THREE from "three";
import { BODY, GROUPS, PART, PARTS } from "./data.ts";
import { type Engine, RIG, type Focus } from "./engine.ts";
import { buildMat } from "./mat.ts";
import { planDisassembly, planFor, planReassembly, type Op } from "./plan.ts";
import { Studio, STUDIO } from "./Studio.tsx";
import styles from "./Viewer.module.css";

type View = "camera" | "mat" | "both";
// Phones start on the camera, since it and the whole mat only fit side by side when tiny.
const firstView = (): View => (window.innerWidth > 760 ? "both" : "camera");
const NONE: ReadonlySet<string> = new Set();

const SIDES: Record<Focus["side"], [number, number, number]> = {
  front: [6, 5, 27],
  windFront: [-15, 6, 23],
  top: [2, 21, 19],
  back: [-10, 9, -26],
  bottom: [4, -11, 23],
};

function lookAt(controls: CameraControls, position: THREE.Vector3, target: THREE.Vector3, animate = true) {
  void controls.setLookAt(position.x, position.y, position.z, target.x, target.y, target.z, animate);
}

function showView(controls: CameraControls, view: View, animate = true) {
  // Narrow windows need more distance to fit the same width.
  const aspect = (controls.camera as THREE.PerspectiveCamera).aspect;
  const far = view === "camera" ? Math.max(1, 1.1 / aspect) : Math.max(1, 1.75 / aspect);
  const target = view === "camera" ? RIG.clone().add(new THREE.Vector3(0, 3, 0)) : view === "mat" ? new THREE.Vector3(0, 0, 16) : new THREE.Vector3(0, 4, 9);
  const offset = view === "camera" ? new THREE.Vector3(9, 8, 26) : view === "mat" ? new THREE.Vector3(0, 74, 12) : new THREE.Vector3(0, 52, 66);
  lookAt(controls, target.clone().addScaledVector(offset, far), target, animate);
}

function Scene({ engine, attach, onResize, onHover, onPick, onGrab }: {
  engine: Engine;
  attach: (controls: CameraControls | null) => void;
  onResize: () => void;
  onHover: (id: string | null) => void;
  onPick: (id: string | null) => void;
  onGrab: () => void;
}) {
  const { size } = useThree();
  const mat = useMemo(() => buildMat(), []);

  useEffect(() => onResize(), [onResize, size.width, size.height]);
  useFrame((_, delta) => engine.tick(delta));

  const partAt = (event: ThreeEvent<PointerEvent | MouseEvent>) => (event.object.userData.partId as string | undefined) ?? null;

  return (
    <>
      <Studio />
      <primitive object={mat} />
      <primitive
        object={engine.root}
        onPointerMove={(event: ThreeEvent<PointerEvent>) => { event.stopPropagation(); onHover(partAt(event)); }}
        onPointerOut={() => onHover(null)}
        onClick={(event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); if (event.delta < 5) onPick(partAt(event)); }}
      />
      <CameraControls
        ref={attach} minDistance={9} maxDistance={400} smoothTime={0.45} maxPolarAngle={Math.PI * 0.72}
        onControlStart={onGrab}
      />
    </>
  );
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export default function Viewer({ engine, sections }: { engine: Engine; sections: ReactNode }) {
  const state = useSyncExternalStore(engine.subscribe, engine.getSnapshot);
  const controls = useRef<CameraControls>(null);
  const following = useRef(true);
  const [view, setView] = useState<View>(firstView);
  const latestView = useRef<View>(view);
  const tip = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<{ id: string; fromList: boolean } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(() => window.innerWidth > 760);
  const [closedGroups, setClosedGroups] = useState<ReadonlySet<string>>(NONE);
  const { out, playing } = state;

  const plan = useMemo(
    () => (selected && PART[selected] ? planFor(out.has(selected) ? "insert" : "remove", selected, out) : []),
    [selected, out],
  );

  // Hovering the list, or choosing a buried part, makes whatever covers it see-through.
  const target = hovered?.id ?? selected;
  const ghosts = useMemo(() => {
    if (!target || !PART[target] || out.has(target) || playing) return NONE;
    if (!hovered?.fromList && target !== selected) return NONE;
    const covering = new Set(planFor("remove", target, out).map(op => op.id));
    const { parent } = PART[target];
    if (parent && !out.has(parent)) covering.add(parent);
    covering.delete(target);
    if (covering.size) covering.add(BODY.id);
    return covering;
  }, [target, hovered, selected, out, playing]);

  useEffect(() => engine.highlight(playing ? null : target, ghosts), [engine, target, ghosts, playing]);
  // The camera is shared, so a chosen part must not stay lit in the shooting section.
  useEffect(() => () => engine.highlight(null), [engine]);

  const show = useCallback((next: View) => {
    setView(next);
    latestView.current = next;
    if (controls.current) showView(controls.current, next);
  }, []);

  useEffect(() => {
    engine.follow(({ side, at }) => {
      if (!following.current || !controls.current) return;
      const centre = at ? at.clone() : RIG.clone().add(new THREE.Vector3(0, 2.4, 0));
      const offset = at ? new THREE.Vector3(3, 21, 15) : new THREE.Vector3(...SIDES[side]);
      const { aspect } = controls.current.camera as THREE.PerspectiveCamera;
      lookAt(controls.current, centre.clone().addScaledVector(offset, Math.max(1, 1.1 / aspect)), centre);
    }, () => { if (following.current) show(firstView()); });
    if (process.env.NODE_ENV !== "production") Object.assign(window, { xd: engine });
  }, [engine, show]);

  // Reframe when the window or the list changes the space available.
  const resize = useCallback(() => {
    if (following.current && !engine.getSnapshot().playing && controls.current) showView(controls.current, latestView.current, false);
  }, [engine]);

  const attach = useCallback((instance: CameraControls | null) => {
    controls.current = instance;
    if (instance) showView(instance, latestView.current, false);
  }, []);

  // On small screens the list covers the camera, so it steps aside once used.
  const clearView = () => { if (window.innerWidth <= 760) setListOpen(false); };

  const run = (ops: Op[]) => {
    clearView();
    following.current = true;
    setSelected(null);
    setHovered(null);
    engine.play(ops, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  };

  const pick = (id: string | null) => {
    if (playing) return;
    clearView();
    setHovered(null);
    if (state.backOpen && id !== "back") engine.swingBack(false);
    if (id === "back" && !out.has("back")) {
      following.current = true;
      engine.swingBack(true);
    }
    setSelected(id);
  };

  const cancel = useCallback(() => {
    if (engine.getSnapshot().backOpen) {
      engine.swingBack(false);
      show(firstView());
    }
    setSelected(null);
  }, [engine, show]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") cancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cancel]);

  const hoverModel = useCallback((id: string | null) => {
    setHovered(current => (id === (current?.id ?? null) ? current : id ? { id, fromList: false } : null));
  }, []);

  const part = selected ? PART[selected] : null;
  const isOut = !!selected && out.has(selected);
  const others = plan.slice(0, -1);
  const name = (id: string) => PART[id]?.name ?? BODY.name;

  return (
    <div className={styles.viewer} data-list={listOpen}>
      {listOpen && (
        <nav className={styles.list} aria-label="Camera parts">
          <header>
            <h1>Minolta XD</h1>
            <p>{out.size ? `${out.size} of ${PARTS.length} parts on the mat` : "Pick a part to take it out."}</p>
          </header>
          <div className={styles.groups}>
            {GROUPS.map(group => {
              const open = !closedGroups.has(group);
              const parts = PARTS.filter(item => item.group === group);
              return (
                <section key={group}>
                  <button
                    type="button" className={styles.group} aria-expanded={open}
                    onClick={() => setClosedGroups(current => { const next = new Set(current); if (!next.delete(group)) next.add(group); return next; })}
                  >
                    {group}<span aria-hidden="true">{open ? "−" : "+"}</span>
                  </button>
                  {open && (
                    <ul>
                      {parts.map(({ id, name: label }) => (
                        <li key={id}>
                          <button
                            type="button" disabled={playing} aria-pressed={selected === id} data-out={out.has(id)}
                            data-lit={hovered?.id === id || (playing && state.step?.id === id)}
                            onClick={() => pick(id)}
                            onPointerEnter={event => { if (event.pointerType === "mouse") setHovered({ id, fromList: true }); }}
                            onPointerLeave={() => setHovered(null)}
                            onFocus={event => { if (event.target.matches(":focus-visible")) setHovered({ id, fromList: true }); }}
                            onBlur={() => setHovered(null)}
                          >
                            {label}{out.has(id) && <small>On mat</small>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
          <footer>
            <button type="button" className={styles.button} disabled={playing || !out.size} onClick={() => run(planReassembly(out))}>Reassemble</button>
            <button type="button" className={styles.button} disabled={playing || out.size === PARTS.length} onClick={() => run(planDisassembly(out))}>Take it all apart</button>
          </footer>
        </nav>
      )}

      <div
        className={styles.stage}
        onPointerMove={event => {
          if (!tip.current) return;
          const box = event.currentTarget.getBoundingClientRect();
          tip.current.style.transform = `translate(${event.clientX - box.left + 16}px, ${event.clientY - box.top + 16}px)`;
        }}
      >
        <Canvas
          {...STUDIO} style={{ cursor: hovered && !playing ? "pointer" : "grab" }}
          onPointerMissed={cancel} aria-label="3D model of a Minolta XD. Use the parts list to operate it by keyboard."
        >
          <Scene engine={engine} attach={attach} onResize={resize} onHover={hoverModel} onPick={pick} onGrab={() => { following.current = false; }} />
        </Canvas>

        {sections}
        <div ref={tip} className={styles.tip} hidden={!hovered || hovered.fromList || playing}>{hovered && name(hovered.id)}</div>

        <button type="button" className={styles.toggle} aria-expanded={listOpen} onClick={() => setListOpen(open => !open)}>
          {listOpen ? "Hide parts" : "Show parts"}
        </button>
        <div className={styles.views} role="group" aria-label="View">
          {(["camera", "mat", "both"] as const).map(option => (
            <button key={option} type="button" aria-pressed={view === option} onClick={() => { following.current = true; show(option); }}>
              {option === "camera" ? "Camera" : option === "mat" ? "Mat" : "Both"}
            </button>
          ))}
        </div>

        {playing && state.step ? (
          <div className={styles.card} data-playing>
            <p className={styles.now} aria-live="polite">
              <strong>{name(state.step.id)}</strong>
              <span>{state.step.type === "remove" ? "Coming out" : "Going back in"} · {state.index + 1} of {state.total}</span>
            </p>
            <progress value={state.index + 1} max={state.total} aria-hidden="true" />
            <div className={styles.actions}>
              <button type="button" className={styles.button} onClick={() => engine.setPaused(!state.paused)}>{state.paused ? "Resume" : "Pause"}</button>
              <div role="group" aria-label="Speed">
                {[1, 2, 4].map(speed => (
                  <button key={speed} type="button" aria-pressed={state.speed === speed} onClick={() => engine.setSpeed(speed)}>{speed}×</button>
                ))}
              </div>
              <button type="button" className={styles.button} onClick={engine.skip}>Skip</button>
            </div>
          </div>
        ) : selected && (
          <div className={styles.card} role="dialog" aria-label={name(selected)}>
            <h2>{name(selected)}</h2>
            <p>{part?.about ?? BODY.about}</p>
            {others.length > 0 && (
              <details>
                <summary>
                  {others.every(op => op.type === "remove") ? `${count(others.length, "part")} must come off first`
                    : others.every(op => op.type === "insert") ? `${count(others.length, "part")} must go back first`
                      : `${count(others.length, "step")} needed first`}
                </summary>
                <ol>{others.map(op => <li key={op.type + op.id}>{name(op.id)}</li>)}</ol>
              </details>
            )}
            <div className={styles.actions}>
              {part && <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => run(plan)}>{isOut ? "Put it back" : "Take it out"}</button>}
              <button type="button" className={styles.button} onClick={cancel}>{part ? "Leave it" : "Close"}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
