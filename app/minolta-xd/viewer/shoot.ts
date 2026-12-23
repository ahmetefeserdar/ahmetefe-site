// The shooting section: film in, settings, the exposure, and the slow story of what
// happens inside. It drives the same camera the repair section takes apart.
import * as THREE from "three";
import { AXIS } from "./data.ts";
import { Beam } from "./beam.ts";
import { EMULSION_AT, Emulsion } from "./emulsion.ts";
import { type Engine, RIG } from "./engine.ts";
import { APERTURES, COMPENSATIONS, FILM_SPEEDS, SPEEDS, expose, apertureLabel, speedLabel, stopsFor, type Settings } from "./exposure.ts";
import { FILM, SCENE, develop, loadPicture, type Developed, type FilmId, type Picture, type SceneId, type Shot } from "./film.ts";
import { REST, modeAngle, type State as Pieces } from "./moves.ts";
import { Roll, TO_SPOOL } from "./roll.ts";
import { CameraSound, closing, opening, shotHits, windHits, type Hit } from "./sound.ts";
import { CURTAIN_TRAVEL, FIRST_CURTAIN, shotAt, shotLength } from "./timing.ts";

export const DISTANCES = [0.45, 0.5, 0.6, 0.8, 1, 1.2, 1.5, 2, 3, 5, 7, 10, 14, 30, 1000];
export const LAST_FRAME = 36;

export type Control = "iso" | "compensation" | "mode" | "speed" | "aperture" | "focus";
export type Spot = "home" | "top" | "film" | "lens" | "back" | "base" | "eye" | "side" | "gate" | "landing" | "close" | "grain" | "grainClose";
export type Taken = Shot & Developed & { id: number; shutter: string };
export type ShootState = Settings & {
  film: FilmId | null;
  scene: SceneId;
  focus: number;
  /** Counter position: 0 is S, 2 is frame 1. */
  counter: number;
  wound: boolean;
  busy: "loading" | "unloading" | "winding" | "shooting" | null;
  /** The shutter is being held open on B. */
  held: boolean;
  looking: boolean;
  /** Finder blacked out, while the mirror is up. */
  dark: boolean;
  /** Blades closed by hand to preview depth of field. */
  preview: boolean;
  /** Play the slow story after each shot. */
  story: boolean;
  /** Play the shutter's sound. */
  sound: boolean;
  title: string;
  caption: string;
  note: string;
  veil: boolean;
  taken: Taken[];
  showing: { shot: Taken; stage: "negative" | "scan" } | null;
};

const START: ShootState = {
  film: null, scene: "zurich", focus: 1000, counter: 0, wound: false, busy: null, held: false, looking: false, dark: false, preview: false, story: true, sound: false,
  title: "", caption: "", note: "", veil: false, taken: [], showing: null,
  mode: "A", speed: 125, aperture: 5.6, iso: 100, compensation: 0,
};

const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = THREE.MathUtils.lerp;

/** Runs animations one after another, and can rush through the rest of a sequence. */
class Timeline {
  private jobs = new Set<{ at: number; length: number; step: (t: number) => void; done: () => void; eased: boolean }>();
  rushing = false;

  run(length: number, step: (t: number) => void = () => {}, eased = true) {
    return new Promise<void>(done => {
      if (this.rushing) {
        step(1);
        return done();
      }
      this.jobs.add({ at: 0, length, step, done, eased });
    });
  }

  tick(delta: number) {
    for (const job of [...this.jobs]) {
      job.at = this.rushing ? job.length : job.at + delta;
      const t = Math.min(1, job.at / job.length);
      job.step(job.eased ? smooth(t) : t);
      if (t === 1) {
        this.jobs.delete(job);
        job.done();
      }
    }
  }
}

export class Shoot {
  private state: ShootState = START;
  private listeners = new Set<() => void>();
  private time = new Timeline();
  private sound = new CameraSound();
  private pictures = new Map<SceneId, Promise<Picture>>();
  private roll: Roll | null = null;
  private beam: Beam | null = null;
  private emulsion: Emulsion | null = null;
  private scene: THREE.Scene | null = null;
  private look: (spot: Spot, seconds?: number) => void = () => {};
  private letGo: (() => void) | null = null;
  private clock = 0;
  private sceneLevel = 0;
  private power = 0;
  private day = new THREE.Color();
  private daylight = 1;
  private see = 1;
  private shotCount = 0;
  /** Where the aperture ring was before S moved it to the green number. */
  private ring: number | null = null;

  constructor(private engine: Engine) {}

  // --- Wiring --------------------------------------------------------------

  enter(scene: THREE.Scene, look: (spot: Spot, seconds?: number) => void) {
    this.scene = scene;
    this.look = look;
    this.day.copy(scene.background as THREE.Color);
    this.daylight = scene.environmentIntensity;
    this.engine.setBack(0);
    this.engine.showTools(false);
    const { counter, wound, film } = this.state;
    this.engine.moves.set({ ...REST, ...this.dials(), counter, first: wound ? 0 : 1, second: wound ? 0 : 1, safe: film ? counter / 40 : -1 });
    if (this.roll) this.engine.root.add(this.roll.group);
    void this.picture();
  }

  leave() {
    this.time.rushing = true;
    this.sound.stop();
    this.letGo?.();
    this.time.tick(1);
    this.update({ looking: false });
    this.setNight(0);
    this.engine.fade(() => 1);
    this.engine.showTools(true);
    this.scene = null;
    this.rest();
  }

  /** Puts the camera back as the repair section expects it. */
  private rest() {
    this.roll?.group.removeFromParent();
    this.engine.setBack(0);
    this.engine.moves.showCurtains(true);
    this.engine.moves.set(REST);
    this.engine.pose();
  }

  tick(delta: number) {
    const step = Math.min(delta, 0.1);
    this.clock += step;
    this.time.tick(step);
    // Dials glide to where they were set.
    const { moves } = this.engine;
    const goal = this.dials();
    const pull = 1 - Math.exp(-step * 11);
    const patch: Partial<Pieces> = { lock: Math.abs(Math.log2(goal.iso / moves.state.iso)) > 0.02 ? 1 : 0 };
    for (const key of ["speed", "mode", "aperture", "compensation"] as const) patch[key] = lerp(moves.state[key], goal[key], pull);
    for (const key of ["iso", "focus"] as const) patch[key] = Math.exp(lerp(Math.log(moves.state[key]), Math.log(goal[key]), pull));
    if (!this.state.busy) patch.iris = lerp(moves.state.iris, this.state.preview ? this.state.aperture : 1.4, pull);
    moves.set(patch);
    this.engine.pose();
    this.beam?.update({ iris: moves.state.iris, mirror: moves.state.mirror, gate: moves.gate(), power: this.power, time: this.clock }, this.sceneLevel);
  }

  private dials() {
    const { speed, mode, aperture, compensation, iso, focus } = this.state;
    return { speed: SPEEDS.indexOf(speed), mode: modeAngle(mode), aperture: APERTURES.indexOf(aperture), compensation, iso, focus };
  }

  private picture() {
    const { scene } = this.state;
    if (!this.pictures.has(scene)) this.pictures.set(scene, loadPicture(SCENE[scene]));
    return this.pictures.get(scene)!;
  }

  // --- Settings ------------------------------------------------------------

  set(patch: Partial<Pick<ShootState, "scene" | "mode" | "speed" | "aperture" | "iso" | "compensation" | "focus" | "story" | "sound" | "preview">>, spot?: Spot) {
    if (this.state.busy && !("story" in patch)) return;
    if (patch.sound) void this.sound.wake();
    if (patch.sound === false) this.sound.stop();
    // S needs the ring on its green number. Leaving S puts the ring back, unless it was moved.
    if (patch.mode && patch.mode !== this.state.mode) {
      const green = APERTURES.at(-1)!;
      if (patch.mode === "S") {
        this.ring = this.state.aperture;
        patch = { aperture: green, ...patch };
      } else if (this.state.mode === "S") {
        if (this.ring && this.state.aperture === green) patch = { aperture: this.ring, ...patch };
        this.ring = null;
      }
    }
    this.update({ ...patch, note: "" });
    if ("scene" in patch) void this.picture();
    if (spot && !this.state.looking) this.look(spot);
  }

  step(control: Control, by: number) {
    const { state } = this;
    const move = <T,>(list: readonly T[], now: T) => list[Math.min(list.length - 1, Math.max(0, list.indexOf(now) + by))];
    if (control === "iso") this.set({ iso: move(FILM_SPEEDS, state.iso) }, "film");
    if (control === "compensation") this.set({ compensation: move(COMPENSATIONS, state.compensation) }, "film");
    if (control === "mode") this.set({ mode: move(["M", "A", "S"] as const, state.mode) }, "top");
    if (control === "speed") this.set({ speed: move(SPEEDS, state.speed) }, "top");
    if (control === "aperture") this.set({ aperture: move(APERTURES, state.aperture) }, "lens");
    if (control === "focus") this.set({ focus: move(DISTANCES, state.focus) }, "lens");
  }

  lookThrough(looking: boolean) {
    if (this.state.busy) return;
    this.look(looking ? "eye" : "home", 0.7);
    this.update({ looking, preview: false, note: "" });
  }

  show(shot: Taken | null) {
    this.update({ showing: shot && { shot, stage: "scan" } });
  }

  skip = () => {
    this.time.rushing = true;
    this.sound.stop();
  };

  // --- Film ----------------------------------------------------------------

  async load(id: FilmId) {
    if (this.state.busy) return;
    if (this.state.film) await this.unload();
    const film = FILM[id];
    const { moves } = this.engine;
    this.begin("loading");
    this.tell("Open the back", "Pull the rewind knob up. That unlatches the back.");
    this.look("back", 1);
    await this.time.run(0.9);
    await this.time.run(0.6, t => moves.set({ knobLift: t }));
    moves.set({ counter: 0 });
    await this.time.run(0.9, t => this.engine.setBack(t));

    this.tell("Drop the roll in", "The long end of its spool points down. Push the knob back in to hold it.");
    this.roll = new Roll(film);
    this.roll.group.position.copy(RIG);
    this.engine.root.add(this.roll.group);
    const place = (x: number, y: number, z: number, tilt: number) => this.roll!.place(new THREE.Vector3(x, y, z).add(RIG), tilt);
    await this.time.run(1.5, t => place(3 * (1 - t), 4 * (1 - t) + Math.sin(t * Math.PI), -13 * (1 - t), 0));
    await this.time.run(0.5, t => moves.set({ knobLift: 1 - t, knobTurn: t * 0.12 }));

    this.tell("Pull the leader across", "Its tip goes in a slot of the take-up spool.");
    await this.time.run(1.6, t => this.roll!.pull(lerp(1.2, TO_SPOOL, t)));
    this.tell("Wind until it grips", "Teeth on the sprocket catch the holes along both edges.");
    await this.stroke(false);
    this.tell("Close the back", "It clicks shut. Foam in the grooves keeps light out.");
    await this.time.run(0.9, t => this.engine.setBack(1 - t));

    if (this.state.iso !== film.iso) {
      this.tell(`Set the film speed to ${film.iso}`, "Hold down the small button and turn the dial, so the meter knows how sensitive this film is. You can change it later.");
      this.look("film", 0.9);
      await this.time.run(1);
      this.update({ iso: film.iso });
      await this.time.run(1.6);
    }

    this.tell("Wind on to frame 1", "The start of the film has seen light, so two blank shots go by. The counter goes from S to 1.");
    this.look("top", 0.9);
    await this.time.run(0.7);
    moves.set({ safe: 0 });
    for (let i = 0; i < 2; i++) {
      await this.fire(1 / 100, 5.6);
      await this.stroke(true);
    }
    this.end({ film: id, wound: true });
    this.look("home", 1);
  }

  async unload() {
    if (this.state.busy || !this.roll) return;
    const { moves } = this.engine;
    this.begin("unloading");
    this.tell("Free the film", "The small button in the base lets the sprocket turn backwards.");
    this.look("base", 1);
    await this.time.run(1);
    await this.time.run(0.35, t => moves.set({ rewindRelease: t }));
    await this.time.run(0.4);

    this.tell("Wind it back into the roll", "Fold out the crank and turn it clockwise until the pull goes slack.");
    this.look("film", 0.9);
    await this.time.run(0.8);
    await this.time.run(0.5, t => moves.set({ crank: t }));
    const { film, knobTurn, safe } = moves.state;
    const length = this.filmOut();
    // The leader slips off the spool near the end, so the last part turns free.
    await this.time.run(4.2, t => {
      moves.set({ knobTurn: knobTurn + t * 11, film: film * (1 - t), safe: t > 0.8 ? -1 : safe * (1 - t) });
      this.roll!.pull(lerp(length, 0, t));
    });
    await this.time.run(0.4, t => moves.set({ crank: 1 - t, rewindRelease: 1 - t }));

    this.tell("Take the roll out", "All the film is safe inside it. The counter goes back to S.");
    this.look("back", 0.9);
    await this.time.run(0.7);
    await this.time.run(0.5, t => moves.set({ knobLift: t }));
    moves.set({ counter: 0, safe: -1 });
    await this.time.run(0.8, t => this.engine.setBack(t));
    await this.time.run(1.3, t => this.roll!.place(new THREE.Vector3(3 * t, 4 * t, -14 * t).add(RIG), 0));
    this.roll.dispose();
    this.roll = null;
    await this.time.run(0.8, t => {
      this.engine.setBack(1 - t);
      moves.set({ knobLift: 1 - t });
    });
    moves.set({ knobTurn: 0 });
    this.end({ film: null, note: "The camera is empty." });
    this.look("home", 1);
  }

  async wind() {
    const { busy, wound, counter, film } = this.state;
    if (busy) return;
    if (wound) return this.update({ note: "Already wound. The lever only moves once per shot." });
    if (film && counter > LAST_FRAME) return this.update({ note: "The lever stops: that was the last frame. Take the film out." });
    this.begin("winding");
    if (!this.state.looking) this.look("top");
    await this.stroke(true);
    this.end({ wound: true });
  }

  private hear(hits: Hit[]) {
    if (this.state.sound && !this.time.rushing) this.sound.play(hits);
  }

  private filmOut() {
    return Math.min(42, TO_SPOOL + this.engine.moves.state.film * 3.8);
  }

  /** One stroke of the wind lever: moves the film a frame and lifts both curtains. */
  private async stroke(counts: boolean) {
    const { moves } = this.engine;
    const { film, counter, safe, first, second } = moves.state;
    this.hear(windHits(0.55, 0.3));
    await this.time.run(0.55, t => {
      // The first 30 degrees do nothing.
      const drive = Math.max(0, (t * 160 - 30) / 130);
      moves.set({
        wind: t, film: film + drive, counter: counts ? counter + drive : counter,
        first: first * (1 - Math.min(1, drive * 1.3)), second: second * (1 - drive), safe: safe >= 0 ? Math.min(1, safe + drive / 40) : safe,
      });
      this.roll?.pull(this.filmOut());
    });
    await this.time.run(0.3, t => moves.set({ wind: 1 - t }));
    if (counts) this.update({ counter: Math.round(moves.state.counter) });
  }

  // --- Exposure ------------------------------------------------------------

  async press() {
    const { state } = this;
    if (state.held) return this.letGo?.();
    if (state.busy || state.showing) return;
    const { moves } = this.engine;
    if (!state.wound) {
      this.update({ note: "Nothing happens: the shutter is not cocked. Wind on first." });
      await this.time.run(0.1, t => moves.set({ button: t }));
      return this.time.run(0.15, t => moves.set({ button: 1 - t }));
    }
    const scene = SCENE[state.scene];
    const setting = expose(state, scene.ev);
    this.begin("shooting");
    const seconds = await this.fire(setting.seconds, setting.aperture);
    this.update({ wound: false });
    if (!state.film) return this.end({ note: `Click. ${speedLabel(seconds)} at ${apertureLabel(setting.aperture)}, but there is no film in the camera.` });

    const film = FILM[state.film];
    const shot: Shot = {
      film: film.id, scene: scene.id, frame: Math.max(1, state.counter - 1), seconds, aperture: setting.aperture, focus: state.focus,
      stops: stopsFor(seconds, setting.aperture, scene.ev, film.iso, film.slowdown),
    };
    if (state.story) await this.tellStory(shot);
    this.update({ veil: true });
    await this.time.run(0.45);
    const picture = await this.picture();
    const result: Taken = { ...shot, ...develop(picture, shot), id: ++this.shotCount, shutter: speedLabel(seconds) };
    this.clearStory();
    this.look("home", 0);
    if (state.story) {
      this.tell("The negative", film.color
        ? "Bright parts of the scene are dark here, and every colour is its opposite. The orange cast is built in, to keep colours clean."
        : "Bright parts of the scene are black silver here, and shadows are clear film.");
      this.update({ showing: { shot: result, stage: "negative" }, veil: false, looking: false });
      await this.time.run(3.6);
    }
    this.end({ showing: { shot: result, stage: "scan" }, veil: false, looking: false, taken: [...this.state.taken, result] });
  }

  /** The exposure at real speed. Returns how long the shutter was open. */
  private async fire(seconds: number | "bulb", aperture: number) {
    const { moves } = this.engine;
    // Moves everything to where it is a given time after contact.
    const pose = (at: number, open: number) => {
      const { blades, mirror, first, second, back } = shotAt(at, open);
      moves.set({ mirror, first, second, iris: 1.4 / (1 - blades * (1 - 1.4 / Math.max(1.4, aperture))), button: 1 - back });
      if (mirror > 0.3 !== this.state.dark) this.update({ dark: mirror > 0.3 });
    };
    await this.time.run(0.12, t => moves.set({ button: t }));
    let open = 0;
    if (seconds === "bulb") {
      const opened = FIRST_CURTAIN + CURTAIN_TRAVEL;
      this.hear(opening());
      await this.time.run(opened, t => pose(t * opened, Infinity), false);
      const start = performance.now();
      this.update({ held: true });
      await new Promise<void>(done => (this.letGo = done));
      this.letGo = null;
      open = Math.max(0.05, (performance.now() - start) / 1000);
      this.update({ held: false });
      this.hear(closing());
      const rest = shotLength(open) - FIRST_CURTAIN - open;
      await this.time.run(rest, t => pose(FIRST_CURTAIN + open + t * rest, open), false);
    } else {
      open = seconds;
      const length = shotLength(open);
      this.hear(shotHits(open));
      await this.time.run(length, t => pose(t * length, open), false);
    }
    this.update({ dark: false });
    return open;
  }

  // --- The slow story ------------------------------------------------------

  private async tellStory(shot: Shot) {
    const { moves } = this.engine;
    const film = FILM[shot.film];
    const label = speedLabel(shot.seconds);
    const closed = Math.max(1.4, shot.aperture);
    this.update({ looking: false });
    this.beam = new Beam(await this.picture());
    this.beam.group.position.copy(RIG);
    this.engine.root.add(this.beam.group);
    moves.set({ first: 0, second: 0, mirror: 0, iris: 1.4 });

    this.tell("Light comes in", "Every point of the scene sends light into the whole lens, which bends it back to a single point. For now the mirror sends it up to the finder.");
    this.look("side", 1.4);
    await this.time.run(1.5, t => {
      this.setNight(t);
      this.setSee(1 - t);
      this.sceneLevel = t * 0.95;
      this.power = t;
    });
    await this.time.run(3.6);

    const stop = apertureLabel(closed);
    this.tell(closed < 1.5 ? "The blades stay open" : `The blades close to ${stop}`, closed < 1.5 ? "At f/1.4 the whole width of the glass is used." : "Six blades narrow the beam. Less light gets in, and more of the scene is sharp.");
    this.look("gate", 1.2);
    await this.time.run(1.6, t => moves.set({ iris: 1.4 / (1 - t * (1 - 1.4 / closed)) }));
    await this.time.run(1.4);
    this.tell("The mirror swings up", "The finder goes dark, and the way to the shutter is clear.");
    await this.time.run(1.3, t => moves.set({ mirror: t }));
    await this.time.run(0.7);

    this.look("landing", 1.2);
    await this.time.run(1);
    // The curtains cross the frame in about 1/100 s, so faster speeds never uncover it all.
    const share = shot.seconds / 0.009;
    this.tell(`The shutter opens for ${label}`, share < 1
      ? "The second curtain starts before the first has finished. A slit runs down the film, so no part of it is lit for longer than the rest."
      : "The first curtain drops and uncovers the whole frame. When time is up, the second drops and covers it. The picture lands upside down.");
    const fall = 2.4;
    const wait = Math.max(0.16, Math.min(share, 1.9)) * fall;
    // Curtains fall at a steady pace, unlike the eased moves elsewhere.
    await this.time.run(fall + wait, t => {
      const at = t * (fall + wait);
      moves.set({ first: Math.min(1, at / fall), second: THREE.MathUtils.clamp((at - wait) / fall, 0, 1) });
    }, false);
    await this.time.run(0.3, t => (this.power = 1 - t));

    this.tell("Nothing shows yet", "Past the closed shutter, the film looks the same as before. The picture is there, but only as a trace far too small to see.");
    this.engine.moves.showCurtains(false);
    this.look("close", 2.2);
    await this.time.run(2.6, t => (this.sceneLevel = 0.95 * (1 - t)));
    this.update({ veil: true });
    await this.time.run(0.5);

    this.emulsion = new Emulsion(film, shot.stops);
    this.scene?.add(this.emulsion.group);
    const chemistry = { light: 0, develop: 0, dye: 0, fix: 0 };
    const mix = (patch: Partial<typeof chemistry>) => this.emulsion!.update(Object.assign(chemistry, patch));
    this.look("grain", 0);
    this.update({ veil: false });
    this.tell("Back to the exposure, thousands of times closer", film.color
      ? "Crystals of silver halide float in gelatin. Each layer catches one colour: blue first, then green, then red."
      : "Crystals of silver halide float in gelatin. They come in many sizes: big ones catch faint light, small ones hold detail in bright parts.");
    await this.time.run(3);
    this.tell("Light leaves specks of silver", `Light knocks electrons loose, and they turn silver ions into metal. About four atoms in one spot are enough. Here ${Math.round(this.emulsion.share * 100)}% of the crystals got that far.`);
    this.look("grainClose", 5);
    await this.time.run(6.5, t => mix({ light: t }));
    await this.time.run(1);

    this.tell("Later, in the lab: developer", film.color
      ? "It turns every crystal with a speck into silver. What is left of the developer then makes dye around it: yellow, magenta and cyan."
      : "It turns every crystal with a speck into black silver, multiplying that trace about a billion times. Crystals without one stay as they were.");
    this.look("grain", 3);
    await this.time.run(film.color ? 5.5 : 5, t => mix({ develop: Math.min(1, t * 1.25), dye: film.color ? Math.max(0, t * 1.5 - 0.5) : 0 }));
    await this.time.run(1.2);
    this.tell(film.color ? "Bleach and fixer" : "Fixer", film.color
      ? "They take out all the silver, used and unused. Only soft clouds of dye are left, and those are your grain."
      : "It washes away the crystals that never saw enough light. The silver that stays is your grain.");
    await this.time.run(3.4, t => mix({ fix: t }));
    await this.time.run(1.8);
  }

  private clearStory() {
    this.beam?.dispose();
    this.emulsion?.dispose();
    this.beam = this.emulsion = null;
    this.sceneLevel = this.power = 0;
    this.setNight(0);
    this.setSee(1);
    this.engine.moves.showCurtains(true);
    this.engine.moves.set({ first: 1, second: 1, mirror: 0, iris: 1.4, button: 0 });
  }

  private setNight(amount: number) {
    if (!this.scene) return;
    (this.scene.background as THREE.Color | null)?.copy(this.day).lerp(new THREE.Color("#0f0e0c"), amount);
    this.scene.environmentIntensity = lerp(this.daylight, this.daylight * 0.5, amount);
  }

  private setSee(amount: number) {
    if (amount === this.see) return;
    this.see = amount;
    const least: Record<string, number> = { frontUnit: 0.22, shutter: 0.5, prism: 0.6, focusingScreen: 0.6, lens: 0.09 };
    this.engine.fade(id => lerp(least[id] ?? 0.055, 1, amount));
    this.roll?.fade(lerp(0.1, 1, amount));
  }

  // --- State ---------------------------------------------------------------

  private begin(busy: NonNullable<ShootState["busy"]>) {
    this.time.rushing = false;
    this.update({ busy, note: "", showing: null, preview: false });
  }

  private end(patch: Partial<ShootState>) {
    this.time.rushing = false;
    this.update({ busy: null, title: "", caption: "", ...patch });
    // The section may have been left while this was still running.
    if (!this.scene) this.rest();
  }

  private tell(title: string, caption: string) {
    this.update({ title, caption });
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  getSnapshot = () => this.state;
  private update(patch: Partial<ShootState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(listener => listener());
  }
}

/** Where the viewer stands for each step: position and target. */
export const SPOTS: Record<Spot, [THREE.Vector3, THREE.Vector3]> = (() => {
  const at = (p: [number, number, number], t: [number, number, number], base = RIG): [THREE.Vector3, THREE.Vector3] => [new THREE.Vector3(...p).add(base), new THREE.Vector3(...t).add(base)];
  return {
    home: at([8, 8, 25], [0, 3.6, 1]),
    top: at([-4.4, 19, -7], [-3.6, 6.6, 0.4]),
    film: at([5.4, 18, -7.5], [4.6, 6.6, 0.2]),
    lens: at([1.2, 19, -5], [0.7, 5, 4.4]),
    back: at([-5, 10, -25], [-1.5, 3, -1.5]),
    base: at([-6, -16, 9], [-1.5, 1, 0]),
    eye: at([AXIS, 6.2, -7], [AXIS, 6, 0]),
    side: at([39, 13, 19], [AXIS, 3.4, 10]),
    gate: at([16, 8, 11], [AXIS, 3.6, 2]),
    landing: at([6.4, 5.4, 9.5], [AXIS, 3.1, -0.6]),
    close: at([1.9, 3.9, 4.4], [AXIS, 3.2, -1.3]),
    grain: at([6, 5, 40], [0, 0.1, 0], EMULSION_AT),
    grainClose: at([1, 3, 20], [-1.6, -0.6, 0], EMULSION_AT),
  };
})();
