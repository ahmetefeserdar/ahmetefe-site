// Everything on the camera that turns, slides or presses. Both sections move the camera
// through here, so a dial behaves the same whether you are shooting or taking it apart.
import * as THREE from "three";
import { AXIS } from "./data.ts";
import { APERTURES } from "./exposure.ts";
import { canvasTexture, finish } from "./materials.ts";

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const rad = THREE.MathUtils.degToRad;
const TOP = 6.5;

/** Turning points of the dials: x and z. */
export const PIVOT = { speed: [-3.19, 0.33], wind: [-5.4, 0], film: [5.1, 0.05] } as const;

// Where each figure is printed round the barrel, in degrees from the index.
const APERTURE_AT = [-17, -8.5, 0, 8, 15.5, 23.5, 31, 39.5, 48];
const FOCUS_AT: [number, number][] = [[0.45, -132], [0.5, -122], [0.6, -104], [0.8, -83], [1, -68], [1.2, -57], [1.5, -46], [2, -34], [3, -22], [5, -13.5], [10, -7], [1000, 0]];
/** Degrees the switch turns from A. The letters sit 14 degrees apart in modeling/top.py. */
const MODE_AT = { M: -14, A: 0, S: 14 };

export type State = {
  /** Lens release button, shutter button, film speed lock, rewind release: 0 is up, 1 is pressed. */
  release: number; button: number; lock: number; rewindRelease: number;
  /** Wind lever: 0 is folded in, 1 is the end of its stroke. */
  wind: number;
  /** Position on the speed dial, counted from O. */
  speed: number;
  mode: number;
  /** Position on the aperture ring, counted from f/1.4. */
  aperture: number;
  /** Metres. */
  focus: number;
  /** How far the blades are closed, as an f-number. */
  iris: number;
  iso: number;
  compensation: number;
  /** Rewind knob: height, turns made, and whether the crank is folded out. */
  knobLift: number; knobTurn: number; crank: number;
  mirror: number;
  /** Curtains. The first opens the frame and the second closes it. */
  first: number; second: number;
  /** Frames wound on, for the spool and sprocket. */
  film: number;
  /** What the counter shows: 0 is S, 2 is frame 1. */
  counter: number;
  /** Red bar that proves film is moving. Below 0 it is out of sight. */
  safe: number;
};

export const REST: State = {
  release: 0, button: 0, lock: 0, rewindRelease: 0, wind: 0, speed: 10, mode: 0, aperture: 2, focus: 1000, iris: 1.4, iso: 100, compensation: 0,
  knobLift: 0, knobTurn: 0, crank: 0, mirror: 0, first: 0, second: 0, film: 0, counter: 0, safe: -1,
};

export const modeAngle = (mode: "M" | "A" | "S") => MODE_AT[mode];

function between(points: [number, number][], at: number) {
  const i = Math.max(1, points.findIndex(([x]) => x >= at));
  const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
  // Distances bunch up towards infinity, so work in one over distance.
  const t = THREE.MathUtils.clamp((1 / at - 1 / x0) / (1 / x1 - 1 / x0), 0, 1);
  return y0 + (y1 - y0) * t;
}

type Parts = (id: string) => { object: THREE.Object3D; home: THREE.Vector3 };

/** How far the rewind knob pulls out, in cm. */
const KNOB_LIFT = 1;

export class Moves {
  state: State = { ...REST };
  private apply: (() => void)[] = [];

  constructor(private parts: Parts) {
    const s = () => this.state;
    this.press("frontTrim", "release", new THREE.Vector3(-0.954, -0.299, 0).multiplyScalar(0.12), () => s().release);
    this.press("speedKnob", "button", new THREE.Vector3(0, -0.13, 0), () => s().button);
    this.press("topCover", "lock", new THREE.Vector3(0, -0.16, 0), () => s().lock);
    this.press("body", "rewind", new THREE.Vector3(0, 0.12, 0), () => s().rewindRelease);

    this.turn("topCover", "mode", [PIVOT.speed[0], TOP, PIVOT.speed[1]], Y, () => rad(s().mode));
    this.turn("filmSpeedDial", "rim", [PIVOT.film[0], TOP, PIVOT.film[1]], Y, () => rad(17 * Math.log2(s().iso / 100)));
    this.turn("lens", "aperture", [AXIS, 3.2, 0], Z, () => {
      const i = Math.min(Math.floor(s().aperture), APERTURE_AT.length - 2);
      return -rad(APERTURE_AT[i] + (APERTURE_AT[i + 1] - APERTURE_AT[i]) * (s().aperture - i));
    });
    this.turn("lens", "focus", [AXIS, 3.2, 0], Z, () => -rad(between(FOCUS_AT, THREE.MathUtils.clamp(s().focus, 0.45, 1000))));
    // Eight teeth of 4.75 mm: the sprocket turns once a frame.
    this.turn("body", "sprocket", [-3.45, 0, -0.85], Y, () => s().film * Math.PI * 2);
    this.turn("body", "spool", [-5.35, 0, -0.45], Y, () => (s().film * 3.8) / 0.76);
    this.turn("frontUnit", "mirror", [AXIS, 4.4, -0.6], X, () => -rad(52) * s().mirror);

    // The crank rests across the knob, 14 degrees round, and flips over its far end.
    const rest = new THREE.Quaternion().setFromAxisAngle(Y, rad(14));
    // The spindle is one piece with the knob: it rises and turns with it.
    const fork = this.pivot("body", "fork", new THREE.Vector3(PIVOT.film[0], TOP, PIVOT.film[1]));
    const seat = fork.position.y;
    this.apply.push(() => {
      fork.position.y = seat + KNOB_LIFT * s().knobLift;
      fork.rotation.y = -s().knobTurn * Math.PI * 2;
    });
    const crank = this.pivot("rewindKnob", "crank", new THREE.Vector3(0, 0, 0.8).applyQuaternion(rest).add(new THREE.Vector3(PIVOT.film[0], TOP + 1.0, PIVOT.film[1])));
    const hinge = X.clone().applyQuaternion(rest);
    this.apply.push(() => crank.quaternion.setFromAxisAngle(hinge, Math.PI * s().crank));

    this.buildIris();
    this.buildCurtains();
    this.buildArms();
    this.buildWindows();
  }

  set(patch: Partial<State>) {
    Object.assign(this.state, patch);
  }

  update() {
    this.apply.forEach(run => run());
  }

  /** Moves whole parts that turn or lift, given where the part would sit at rest. */
  carry(partId: string, pose: { p: THREE.Vector3; q: THREE.Quaternion }, rig: THREE.Vector3) {
    const spin = ([x, z]: readonly [number, number], angle: number) => {
      if (!angle) return;
      const turn = new THREE.Quaternion().setFromAxisAngle(Y, angle);
      const at = new THREE.Vector3(x + rig.x, 0, z + rig.z);
      pose.p.sub(at).applyQuaternion(turn).add(at);
      pose.q.premultiply(turn);
    };
    const s = this.state;
    if (partId === "windLever") spin(PIVOT.wind, rad(160) * s.wind);
    if (partId === "speedKnob") spin(PIVOT.speed, rad(20.4 * (s.speed - 10)));
    if (partId === "compLever") spin(PIVOT.film, rad(-17.4 * s.compensation));
    if (partId === "rewindKnob") {
      spin(PIVOT.film, -s.knobTurn * Math.PI * 2);
      pose.p.y += KNOB_LIFT * s.knobLift;
    }
  }

  // --- Setup ---------------------------------------------------------------

  /** Puts a moving piece in a group whose origin is its turning point. */
  private pivot(part: string, piece: string, at: THREE.Vector3) {
    const { object, home } = this.parts(part);
    const model = object.children.find(child => child.name === `${part}_${piece}`)!;
    const group = new THREE.Group();
    group.position.copy(at).sub(home);
    group.name = piece;
    object.add(group);
    group.add(model);
    model.position.sub(group.position);
    return group;
  }

  private press(part: string, piece: string, travel: THREE.Vector3, amount: () => number) {
    const group = this.pivot(part, piece, this.parts(part).home);
    this.apply.push(() => group.position.copy(travel).multiplyScalar(amount()));
  }

  private turn(part: string, piece: string, at: [number, number, number], axis: THREE.Vector3, angle: () => number) {
    const group = this.pivot(part, piece, new THREE.Vector3(...at));
    this.apply.push(() => group.quaternion.setFromAxisAngle(axis, angle()));
  }

  /** Adds something made here to a part, placed in the camera's own frame. */
  private attach(part: string, object: THREE.Object3D, name: string) {
    const target = this.parts(part);
    object.position.sub(target.home);
    object.name = name;
    target.object.add(object);
  }

  /** Six curved blades that swing in together. */
  private buildIris() {
    const iris = new THREE.Group();
    iris.position.set(AXIS, 3.2, 4.86);
    const shape = new THREE.Shape();
    // The inner edge bows out slightly, which rounds the opening.
    const bow = (x: number) => 0.035 * (1 - (x / 1.3) ** 2);
    shape.moveTo(-1.3, 0);
    for (let x = -1.2; x <= 1.31; x += 0.1) shape.lineTo(x, bow(x));
    shape.lineTo(1.15, 0.75).quadraticCurveTo(0, 1.25, -1.15, 0.75).closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false, curveSegments: 16 });
    const metal = finish("blade");
    metal.color.set("#26272a");
    metal.side = THREE.DoubleSide;
    const blades = Array.from({ length: 6 }, (_, i) => {
      const blade = new THREE.Mesh(geometry, metal);
      blade.receiveShadow = true;
      const arm = new THREE.Group().add(blade);
      arm.rotation.z = (i * Math.PI) / 3;
      blade.rotation.x = 0.012;
      arm.position.z = i * 0.007;
      iris.add(arm);
      return blade;
    });
    this.attach("lens", iris, "iris");
    this.apply.push(() => {
      const radius = 1.04 * (APERTURES[0] / Math.max(APERTURES[0], this.state.iris));
      for (const blade of blades) {
        // Blades pivot near one end, so they slide sideways a little as they close.
        blade.position.set((1.04 - radius) * -0.35, radius, 0);
        blade.rotation.z = (1.04 - radius) * 0.14;
        blade.position.y += Math.sin(blade.rotation.z) * blade.position.x * -1;
      }
    });
  }

  /** Two sets of five metal blades that drop past the frame, one after the other. */
  private buildCurtains() {
    const { object } = this.parts("shutter");
    const still = object.children.find(child => child.name === "shutter_blades")!;
    still.removeFromParent();
    const group = new THREE.Group();
    const geometry = new THREE.BoxGeometry(4.1, 0.6, 0.008);
    const make = (z: number, step: number) => {
      const metal = finish("blade");
      return Array.from({ length: 5 }, (_, k) => {
        const blade = new THREE.Mesh(geometry, metal);
        blade.position.set(AXIS - 0.1, 0, z + k * step);
        blade.castShadow = blade.receiveShadow = true;
        group.add(blade);
        return blade;
      });
    };
    const first = make(-0.868, 0.011);
    const second = make(-0.9, -0.018);
    this.attach("shutter", group, "curtains");
    this.apply.push(() => {
      const { top, bottom } = this.gate();
      first.forEach((blade, k) => (blade.position.y = Math.min(2.2 + k * 0.5, top - 0.3 - (4 - k) * 0.03)));
      second.forEach((blade, k) => (blade.position.y = Math.max(2.2 + k * 0.5, bottom + 0.3 + k * 0.03)));
    });
  }

  /** The arms carry the second curtain, so they clear the frame while it is up. */
  private buildArms() {
    ([["arm1", 2.45, 0.3217, 4.62], ["arm2", 3.7, 0.149, 4.85]] as const).forEach(([piece, y, tilt, up]) => {
      const arm = this.pivot("shutter", piece, new THREE.Vector3(AXIS - 2.3, y, -1));
      const seat = arm.position.y;
      this.apply.push(() => {
        const raised = 1 - this.state.second;
        arm.rotation.z = -tilt * raised;
        arm.position.y = seat + (up - y) * raised;
      });
    });
  }

  /** Hides the shutter curtains, to look straight at the film. */
  showCurtains(on: boolean) {
    for (const name of ["curtains", "arm1", "arm2"]) {
      const piece = this.parts("shutter").object.getObjectByName(name);
      if (piece) piece.visible = on;
    }
  }

  /** The opening between the curtains: light passes above `top` and below `bottom`. */
  gate() {
    return { top: THREE.MathUtils.lerp(4.5, 1.95, this.state.first), bottom: THREE.MathUtils.lerp(4.45, 1.92, this.state.second) };
  }

  /** Little windows whose figures move: film speed, frame counter and the film signal. */
  private buildWindows() {
    const window = (width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
      const texture = canvasTexture(width, height, draw);
      const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 });
      const redraw = () => {
        draw((texture.image as HTMLCanvasElement).getContext("2d")!);
        texture.needsUpdate = true;
      };
      return { material, redraw };
    };
    const blank = (ctx: CanvasRenderingContext2D, size: number) => {
      ctx.fillStyle = "#121213";
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.fillStyle = "#ece8da";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `500 ${size}px "DIN Alternate", "Avenir Next Condensed", "Arial Narrow", sans-serif`;
    };
    const onChange = (key: keyof State, redraw: () => void) => {
      let last: number | null = null;
      this.apply.push(() => {
        if (this.state[key] === last) return;
        last = this.state[key];
        redraw();
      });
    };

    // Film speed: a curved slot. Figures every full stop, dots for the thirds between.
    const [from, to, inner, outer] = [256, 287, 1.035, 1.265];
    const slot = new THREE.PlaneGeometry(1, 1, 16, 1);
    const spots = slot.getAttribute("position");
    for (let i = 0; i < spots.count; i++) {
      const angle = rad(from + (to - from) * (spots.getX(i) + 0.5));
      const r = outer + (inner - outer) * (spots.getY(i) + 0.5);
      spots.setXYZ(i, PIVOT.film[0] - r * Math.cos(angle), TOP + 0.2 + 0.3495, PIVOT.film[1] + r * Math.sin(angle));
    }
    slot.computeVertexNormals();
    const asa = window(320, 120, ctx => {
      blank(ctx, 72);
      const perStop = (320 / (to - from)) * 17;
      for (let third = -9; third <= 15; third++) {
        const x = 160 + (third / 3 - Math.log2(this.state.iso / 100)) * perStop;
        if (third % 3 === 0) ctx.fillText(String(third === -9 ? 12 : 100 * 2 ** (third / 3)), x, 62);
        else ctx.fillRect(x - 5, 56, 10, 10);
      }
    });
    asa.material.side = THREE.DoubleSide;
    this.attach("filmSpeedDial", new THREE.Mesh(slot, asa.material), "asa");
    onChange("iso", asa.redraw);

    const counter = window(90, 132, ctx => {
      blank(ctx, 46);
      for (let i = 0; i <= 38; i++) {
        const y = 66 - (i - this.state.counter) * 40;
        ctx.fillStyle = i === 0 ? "#e2412f" : "#ece8da";
        if (i !== 1) ctx.fillText(i === 0 ? "S" : String(i - 1), 45, y);
        else ctx.fillRect(41, y - 4, 8, 8);
      }
    });
    const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.43), counter.material);
    dial.rotation.set(-Math.PI / 2, 0, Math.PI);
    dial.position.set(PIVOT.wind[0] - 0.9, TOP + 0.0055, PIVOT.wind[1] + 0.1);
    this.attach("topCover", dial, "count");
    onChange("counter", counter.redraw);

    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.11), new THREE.MeshStandardMaterial({ color: "#d8321f", roughness: 0.5 }));
    bar.rotation.y = Math.PI;
    this.attach("topCover", bar, "safe");
    const rest = bar.position.clone();
    this.apply.push(() => {
      bar.visible = this.state.safe >= 0;
      bar.position.set(-4.98 - 0.35 * Math.max(0, this.state.safe), 6.17, -1.4575).add(rest);
    });
  }
}
