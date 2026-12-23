"use client";

import { CameraControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import * as THREE from "three";
import { Cassette, Dial, Icon, ModePlate } from "./Controls.tsx";
import { type Engine, RIG } from "./engine.ts";
import { APERTURES, DISTANCES, COMPENSATIONS, FILM_SPEEDS, SPEEDS, advice, apertureLabel, shakes, type Speed } from "./exposure.ts";
import { FILM, FILMS, SCENE, SCENES, type FilmId } from "./film.ts";
import Finder from "./Finder.tsx";
import { LAST_FRAME, SPOTS, type Control, type Shoot, type Spot } from "./shoot.ts";
import styles from "./Shooting.module.css";
import shared from "./Viewer.module.css";
import { Studio, STUDIO } from "./Studio.tsx";

type Touch = Control | "press" | "wind" | "finder";
const TOUCH: Record<Touch, string> = {
  iso: "Film speed: drag to turn", compensation: "Exposure adjustment: drag", mode: "Mode switch: drag", speed: "Shutter speed: drag to turn",
  aperture: "Aperture ring: drag to turn", focus: "Focus ring: drag to turn", press: "Shutter button: press", wind: "Wind lever: press to wind", finder: "Look through the finder",
};

/** Which control a piece of the model belongs to. */
function touching(object: THREE.Object3D | null): Touch | null {
  for (let at = object; at; at = at.parent) {
    if (at.name === "button") return "press";
    if (at.name === "mode" || at.name === "aperture" || at.name === "focus") return at.name;
  }
  const part = object?.userData.partId as string | undefined;
  const parts: Record<string, Touch> = { filmSpeedDial: "iso", compLever: "compensation", speedKnob: "speed", windLever: "wind" };
  return (part && parts[part]) || null;
}

function place(controls: CameraControls, spot: Spot, seconds: number) {
  const [position, target] = SPOTS[spot];
  const { aspect } = controls.camera as THREE.PerspectiveCamera;
  // Narrow windows need more distance to fit the same width.
  const far = spot === "eye" || spot === "close" ? 1 : Math.max(1, 1.15 / aspect);
  const from = target.clone().addScaledVector(position.clone().sub(target), far);
  controls.smoothTime = Math.max(0.12, seconds * 0.42);
  void controls.setLookAt(from.x, from.y, from.z, target.x, target.y, target.z, seconds > 0);
}

function World({ engine, shoot, onHover }: { engine: Engine; shoot: Shoot; onHover: (touch: Touch | null) => void }) {
  const scene = useThree(state => state.scene);
  const controls = useRef<CameraControls>(null);

  useEffect(() => {
    shoot.enter(scene, (spot, seconds = 0.8) => { if (controls.current) place(controls.current, spot, seconds); });
    if (controls.current) place(controls.current, "home", 0);
    if (process.env.NODE_ENV !== "production") Object.assign(window, { shoot, xd: engine, view: controls.current });
    return () => shoot.leave();
  }, [engine, shoot, scene]);
  useFrame((_, delta) => shoot.tick(delta));

  const grab = (event: ThreeEvent<PointerEvent>) => {
    const touch = touching(event.object);
    if (!touch || shoot.getSnapshot().busy && !shoot.getSnapshot().held) return;
    event.stopPropagation();
    if (touch === "press") return void shoot.press();
    if (touch === "wind") return void shoot.wind();
    if (touch === "finder") return shoot.lookThrough(true);
    const { current } = controls;
    if (current) current.enabled = false;
    let [last, moved] = [event.clientX, false];
    const move = ({ clientX }: PointerEvent) => {
      const clicks = Math.trunc((clientX - last) / 22);
      if (!clicks) return;
      moved = true;
      last += clicks * 22;
      shoot.step(touch, clicks);
    };
    const drop = () => {
      if (current) current.enabled = true;
      if (!moved) shoot.step(touch, 1);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", drop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);
  };

  return (
    <>
      <Studio desk={RIG.y} />
      <primitive
        object={engine.root} onPointerDown={grab} onPointerOut={() => onHover(null)}
        onPointerMove={(event: ThreeEvent<PointerEvent>) => { event.stopPropagation(); onHover(touching(event.object)); }}
      />
      <CameraControls ref={controls} minDistance={1} maxDistance={120} maxPolarAngle={Math.PI * 0.86} />
    </>
  );
}

const distance = (metres: number) => (metres >= 1000 ? "∞" : `${metres} m`);
const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`.replace("-", "−"));

export default function Shooting({ engine, shoot, sections }: { engine: Engine; shoot: Shoot; sections: ReactNode }) {
  const state = useSyncExternalStore(shoot.subscribe, shoot.getSnapshot);
  const [hovered, setHovered] = useState<Touch | null>(null);
  const [open, setOpen] = useState(() => window.innerWidth > 760);
  const [peek, setPeek] = useState<FilmId>();
  const tip = useRef<HTMLDivElement>(null);
  const { busy, film, showing, looking } = state;
  const locked = !!busy;
  const scene = SCENE[state.scene];
  const shown = peek ?? state.film;
  const about = shown && FILM[shown];
  const frame = state.counter < 2 ? "S" : state.counter - 1;
  const hover = useCallback((touch: Touch | null) => setHovered(touch), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // In the finder the arrows work the lens, unless a control on the page needs them.
      const lens = ({ ArrowLeft: ["focus", -1], ArrowRight: ["focus", 1], ArrowDown: ["aperture", -1], ArrowUp: ["aperture", 1] } as Record<string, [Control, number]>)[event.key];
      if (lens && shoot.getSnapshot().looking && !(event.target as HTMLElement).closest?.("input, nav")) {
        event.preventDefault();
        return shoot.step(...lens);
      }
      if (event.key !== "Escape") return;
      if (shoot.getSnapshot().busy) shoot.skip();
      else if (shoot.getSnapshot().showing) shoot.show(null);
      else if (shoot.getSnapshot().looking) shoot.lookThrough(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shoot]);

  const fraction = (speed: Speed) => (typeof speed === "number" && speed > 1 ? `1/${speed}` : speed === 1 ? "1 s" : `${speed}`);
  const dials: Record<Exclude<Control, "mode">, [string, readonly unknown[], string[]]> = {
    iso: ["Film speed", FILM_SPEEDS, FILM_SPEEDS.map(String)], compensation: ["Adjustment", COMPENSATIONS, COMPENSATIONS.map(signed)], speed: ["Speed", SPEEDS, SPEEDS.map(fraction)],
    aperture: ["Aperture", APERTURES, APERTURES.map(value => `f/${value}`)], focus: ["Focus", DISTANCES, DISTANCES.map(distance)],
  };
  const automatic = typeof state.speed === "number" ? ({ A: "speed", S: "aperture", M: null } as const)[state.mode] : null;
  const dial = (control: Exclude<Control, "mode">) => {
    const [label, list, values] = dials[control];
    const idle = automatic === control;
    return <Dial key={control} label={idle ? `${label}: auto` : label} values={values} at={list.indexOf(state[control])} disabled={locked} idle={idle} onStep={by => shoot.step(control, by)} />;
  };
  const modes = <ModePlate mode={state.mode} disabled={locked} onMode={mode => shoot.set({ mode }, "top")} />;
  // One line that says what to do next, or what the meter makes of the settings.
  const hint = state.note || (!state.wound ? "Wind on to get ready" : looking ? advice(state, scene.ev) : film ? "Ready to shoot" : "Choose a film to begin");

  return (
    // No menu on right click or long press, so the photos are not offered for saving.
    <div className={shared.viewer} data-list={open} onContextMenu={event => event.preventDefault()}>
      {open && (
        <nav className={shared.list} aria-label="Shooting controls">
          <header>
            <h1>Take a photo</h1>
            <p>{film ? `${FILM[film].name} · ${state.counter < 2 ? "not wound on yet" : `frame ${Math.min(LAST_FRAME, state.counter - 1)}`}` : "Load a film to begin."}</p>
          </header>
          <div className={styles.panel}>
            <section>
              <h2>Film</h2>
              <div className={styles.films}>
                {FILMS.map(item => (
                  <button key={item.id} type="button" className={shared.button} disabled={locked || film === item.id} aria-label={`${item.name}. ${item.about}`} aria-pressed={film === item.id} onPointerEnter={() => setPeek(item.id)} onPointerLeave={() => setPeek(undefined)} onFocus={() => setPeek(item.id)} onBlur={() => setPeek(undefined)} onClick={() => { if (window.innerWidth <= 760) setOpen(false); void shoot.load(item.id); }}>
                    <Cassette film={item} />
                    {item.short}
                  </button>
                ))}
              </div>
              <p className={styles.about}>{about ? <><strong>{about.name}</strong><br />{about.about}</> : "From slow and fine to fast and coarse."}</p>
              {film && <button type="button" className={shared.button} disabled={locked} onClick={() => { if (window.innerWidth <= 760) setOpen(false); void shoot.unload(); }}>Rewind and take it out</button>}
              <div className={styles.pair}>{dial("iso")}{!looking && dial("compensation")}</div>
              {film && state.iso !== FILM[film].iso && <p className={styles.hint}>The film is {FILM[film].iso}, so photos come out {state.iso > FILM[film].iso ? "darker" : "brighter"} in A and S.</p>}
            </section>

            <section>
              <h2>Scene</h2>
              <div className={styles.scenes}>
                {SCENES.map(item => (
                  <button key={item.id} type="button" disabled={locked} aria-pressed={state.scene === item.id} onClick={() => shoot.set({ scene: item.id })}>
                    <i style={{ backgroundImage: `url(${item.small})` }} aria-hidden="true" />
                    <span>{item.name}<small>{item.light}</small></span>
                  </button>
                ))}
              </div>
            </section>

            {/* In the finder these sit under the picture instead. */}
            {!looking && (
              <section>
                <h2>Exposure</h2>
                <div className={styles.pair}>{modes}{dial("speed")}{dial("aperture")}{dial("focus")}</div>
                <p className={styles.hint}>{advice(state, scene.ev)}.</p>
              </section>
            )}

            {state.taken.length > 0 && (
              <section>
                <h2>Photos</h2>
                <div className={styles.roll}>
                  {state.taken.map(shot => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <button key={shot.id} type="button" disabled={locked} aria-label={`Frame ${shot.frame}, ${FILM[shot.film].name}`} onClick={() => shoot.show(shot)}><img src={shot.scan} alt="" draggable={false} /></button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </nav>
      )}

      <div
        className={shared.stage}
        onPointerMove={event => {
          if (!tip.current) return;
          const box = event.currentTarget.getBoundingClientRect();
          tip.current.style.transform = `translate(${event.clientX - box.left + 16}px, ${event.clientY - box.top + 16}px)`;
        }}
      >
        <Canvas {...STUDIO} style={{ cursor: hovered && !locked ? "pointer" : "grab" }} aria-label="3D model of the camera. Every control is also in the panel.">
          <World engine={engine} shoot={shoot} onHover={hover} />
        </Canvas>
        {looking && <Finder state={state} onFocus={by => shoot.step("focus", by)} />}
        <div className={styles.veil} data-on={state.veil} />

        {sections}
        {!showing && !busy && (
          <div className={`${shared.corner} ${styles.switches}`}>
            {([["story", "Animation", "After each photo, show the light coming in and the film being developed"], ["sound", "Sound", "Hear the shutter at the speed it fires, and the wind lever"]] as const).map(([key, label, title]) => (
              <label key={key} title={title}>{label}<input type="checkbox" role="switch" checked={state[key]} onChange={event => shoot.set({ [key]: event.target.checked })} /></label>
            ))}
          </div>
        )}
        <div ref={tip} className={shared.tip} hidden={!hovered || locked || looking || !!showing}>{hovered && TOUCH[hovered]}</div>
        <button type="button" className={shared.toggle} aria-expanded={open} onClick={() => setOpen(now => !now)}>{open ? "Hide controls" : "Show controls"}</button>

        {showing && (
          // Pressing the dark area around the photo goes back too.
          <figure className={styles.result} onClick={event => { if (!busy && !(event.target as HTMLElement).closest("img, figcaption")) shoot.show(null); }}>
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={showing.shot.negative} alt="" draggable={false} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={showing.shot.scan} alt={`Film scan of ${SCENE[showing.shot.scene].name}`} data-on={showing.stage === "scan"} draggable={false} />
            </div>
            {!busy && (
              <figcaption className={shared.card}>
                <div>
                  <h2>{FILM[showing.shot.film].name}, frame {showing.shot.frame}</h2>
                  <p>{showing.shot.shutter} at {apertureLabel(showing.shot.aperture)}, {exposed(showing.shot.stops)}</p>
                  {shakes(showing.shot.seconds) && <p>Blurred by hand shake: {showing.shot.shutter} is too slow to hold by hand. Try a wider aperture.</p>}
                </div>
                <button type="button" className={`${shared.button} ${shared.primary}`} autoFocus onClick={() => shoot.show(null)}><Icon name="camera" />Back to the camera</button>
              </figcaption>
            )}
          </figure>
        )}

        {busy && state.title && !state.held ? (
          <div className={`${shared.card} ${styles.story}`} data-result={!!showing}>
            <h2 aria-live="polite">{state.title}</h2>
            <p>{state.caption}</p>
            <button type="button" className={shared.button} onClick={shoot.skip}>Skip</button>
          </div>
        ) : !showing && (
          <div className={`${shared.card} ${styles.deck}`} data-looking={looking}>
            <h2 role="status">{hint}</h2>
            {looking && <div className={styles.dials}>{modes}{(["speed", "aperture", "focus", "compensation"] as const).map(dial)}</div>}
            <div className={styles.keys}>
              <button type="button" disabled={locked} onClick={() => shoot.lookThrough(!looking)}><Icon name={looking ? "camera" : "finder"} />{looking ? "Lower" : "Look"}</button>
              {looking && <button type="button" disabled={locked} aria-pressed={state.preview} title="Close the blades to see how much is sharp" onClick={() => shoot.set({ preview: !state.preview })}><Icon name="blades" />Preview</button>}
              <button type="button" className={styles.release} data-ready={state.wound} disabled={locked && !state.held} onClick={() => void shoot.press()}><i aria-hidden="true" />{state.held ? "Close" : "Shoot"}</button>
              <button type="button" className={state.wound ? undefined : shared.primary} disabled={locked || state.wound} onClick={() => void shoot.wind()}><Icon name="wind" />{state.wound && film ? `Frame ${frame}` : "Wind"}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function exposed(stops: number) {
  const size = Math.abs(stops);
  if (size < 0.35) return "exposed as metered";
  return `${size.toFixed(1)} stop${size.toFixed(1) === "1.0" ? "" : "s"} ${stops > 0 ? "over" : "under"}`;
}
