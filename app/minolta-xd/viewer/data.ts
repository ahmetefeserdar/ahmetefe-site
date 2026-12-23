// Every part of the camera: what holds it, what is in its way and where it goes.
// Units are centimetres in the camera's own frame: x right, y up from the base,
// z towards the lens. Seen from the front, the wind lever is on the left (-x).
//
// Removal order follows the Minolta XD-11 repair guide (pages 11, 21 and 37) and
// the service manual's exploded drawings. Sizes come from reference/README.md; parts
// inside the camera are fitted to the space the drawings show.

export type Vec3 = [number, number, number];
export type Group = "Outside" | "Top" | "Front" | "Inside" | "Bottom";
export type ToolId = "driver" | "wrench" | "iron";
export type Side = "front" | "windFront" | "top" | "back" | "bottom";

export type Fastener = {
  kind: "screw" | "ring" | "cap" | "wire";
  at: Vec3;
  /** Direction the fastener comes out. */
  axis: Vec3;
  length?: number;
  radius?: number;
  color?: string;
  /** Mesh in xd.glb to use in place of a generated shape. */
  model?: string;
};

export type Part = {
  id: string;
  name: string;
  group: Group;
  /** One plain sentence shown on the prompt. */
  about: string;
  /** Parts that must be out before this one can move. */
  blockedBy: string[];
  /** Parts that must be in the camera while this one moves. */
  requires?: string[];
  /** The part this one is mounted on, when that part can itself be removed. */
  parent?: string;
  fasteners: Fastener[];
  /** Tool used on the part itself, when it is its own fastener. */
  tool?: ToolId;
  /** Path out of the camera, as offsets from home. */
  exit: Vec3[];
  /** Turns made around the first exit direction while coming loose. */
  twist?: number;
  hinge?: { at: Vec3; angle: number };
  side: Side;
  /** Spot on the mat: centre, printed outline size and resting rotation. */
  mat: { x: number; z: number; w: number; d: number; round?: boolean; rx?: number };
};

/** The lens axis sits off centre, towards the rewind side. */
export const AXIS = 0.74;

const UP: Vec3 = [0, 1, 0];
const DOWN: Vec3 = [0, -1, 0];
const FRONT: Vec3 = [0, 0, 1];
const BACK: Vec3 = [0, 0, -1];
const FACE_UP = -Math.PI / 2;
const FACE_DOWN = Math.PI / 2;

const screw = (at: Vec3, axis: Vec3, length = 0.4, radius = 0.17, color?: string): Fastener => ({ kind: "screw", at, axis, length, radius, color });
const BLACK = "#1d1d1f";

export const GROUPS: Group[] = ["Outside", "Top", "Front", "Inside", "Bottom"];

export const PARTS: Part[] = [
  {
    id: "lens", name: "50mm lens", group: "Outside", side: "front",
    about: "Minolta MD 50mm f/1.4. It twists off the bayonet mount.",
    blockedBy: [], fasteners: [], exit: [[0, 0, 4]], twist: 0.15,
    mat: { x: -28, z: 15, w: 6.8, d: 6.8, round: true, rx: FACE_UP },
  },
  {
    id: "back", name: "Back cover", group: "Outside", side: "back",
    about: "Pulling up the rewind knob unlatches it. A sprung hinge pin holds it on.",
    blockedBy: [], fasteners: [], exit: [[-4, 0, -2]],
    hinge: { at: [-6.75, 0, -0.66], angle: 1.75 },
    mat: { x: -24, z: 6.5, w: 13.8, d: 5.1, rx: FACE_DOWN },
  },
  {
    id: "leatherWind", name: "Leatherette, wind side", group: "Outside", side: "windFront",
    about: "Glued on. It hides two of the four front screws.",
    blockedBy: ["selfTimer"], fasteners: [], exit: [[0, 0, 2.5]],
    mat: { x: -20.3, z: 15, w: 6.2, d: 4.9, rx: FACE_UP },
  },
  {
    id: "leatherRewind", name: "Leatherette, rewind side", group: "Outside", side: "front",
    about: "Glued on. It hides the other two front screws.",
    blockedBy: [], fasteners: [], exit: [[0, 0, 2.5]],
    mat: { x: -20.3, z: 25.2, w: 4.7, d: 4.9, rx: FACE_UP },
  },
  {
    id: "windLever", name: "Wind lever", group: "Top", side: "top",
    about: "Advances the film and cocks the shutter. A return spring hooks on underneath.",
    blockedBy: [], exit: [[0, 2, 0]],
    fasteners: [{ kind: "cap", at: [-5.4, 7.1, 0], axis: UP, radius: 0.81, model: "windCap" }],
    mat: { x: -13, z: 12, w: 4.3, d: 3.2 },
  },
  {
    id: "coverRing", name: "Top cover ring", group: "Top", side: "top",
    about: "Clamps the top cover down around the wind shaft.",
    blockedBy: ["windLever"], fasteners: [], tool: "wrench", exit: [[0, 1.6, 0]], twist: 3,
    mat: { x: -8, z: 12, w: 2, d: 2, round: true },
  },
  {
    id: "speedKnob", name: "Shutter speed dial", group: "Top", side: "top",
    about: "Sets the shutter speed. The shutter button sits in its centre.",
    blockedBy: [], exit: [[0, 2, 0]],
    fasteners: [{ kind: "ring", at: [-3.19, 7.13, 0.33], axis: UP, radius: 0.69, model: "speedRing" }],
    mat: { x: -3.4, z: 12, w: 3, d: 3, round: true },
  },
  {
    id: "releasePin", name: "Release pin", group: "Top", side: "top",
    about: "Loose under the speed dial, so it is easy to lose. It carries your finger's press to the switches.",
    blockedBy: ["speedKnob"], fasteners: [], exit: [[0, 2.4, 0]],
    mat: { x: -13, z: 19, w: 1.4, d: 1.4, round: true },
  },
  {
    id: "rewindKnob", name: "Rewind knob", group: "Top", side: "top",
    about: "Winds the film back into its canister. With the back off, it unscrews from its shaft.",
    blockedBy: ["back"], fasteners: [], exit: [[0, 2.2, 0]], twist: 3,
    mat: { x: -8.3, z: 19, w: 2.4, d: 2.4, round: true },
  },
  {
    id: "filmSpeedDial", name: "Film speed dial", group: "Top", side: "top",
    about: "Tells the light meter which film is loaded, from ASA 12 to 3200.",
    blockedBy: ["rewindKnob"], exit: [[0, 1.8, 0]],
    fasteners: [{ kind: "ring", at: [5.1, 7.1, 0.05], axis: UP, radius: 0.48, model: "filmRing" }],
    mat: { x: -3.4, z: 19, w: 3, d: 3, round: true },
  },
  {
    id: "compLever", name: "Exposure compensation lever", group: "Top", side: "top",
    about: "Shifts the exposure up or down in steps, using a small detent plate.",
    blockedBy: ["filmSpeedDial"], exit: [[0, 1.6, 0]],
    fasteners: [screw([4.4, 6.54, -0.35], UP, 0.25, 0.12), screw([5.8, 6.54, 0.4], UP, 0.25, 0.12)],
    mat: { x: -8.3, z: 25.5, w: 3.4, d: 2.8 },
  },
  {
    id: "topCover", name: "Top cover", group: "Top", side: "top",
    about: "The shell over the viewfinder and electronics, with the flash shoe and eyepiece.",
    blockedBy: ["windLever", "coverRing", "speedKnob", "releasePin", "back", "rewindKnob", "filmSpeedDial", "compLever", "windowPlate"],
    exit: [[0, 4, 0]],
    fasteners: [screw([3.45, 5.52, -1.45], BACK, 0.4, 0.13, BLACK)],
    mat: { x: -8, z: 5.55, w: 14, d: 5.3 },
  },
  {
    id: "windowPlate", name: "Aperture window plate", group: "Front", side: "front",
    about: "A small window that lets the viewfinder read the lens aperture. Its two long screws also hold the top cover.",
    blockedBy: ["lens"], exit: [[0, 0, 2]],
    fasteners: [screw([AXIS - 1.79, 6.17, 2.74], FRONT, 0.7, 0.15, BLACK), screw([AXIS + 1.79, 6.17, 2.74], FRONT, 0.7, 0.15, BLACK)],
    mat: { x: 12, z: 4.6, w: 4.7, d: 1.9, rx: FACE_UP },
  },
  {
    id: "frontTrim", name: "Front trim", group: "Front", side: "front",
    about: "The black surround of the lens mount. The stop-down button sits loose in its side.",
    blockedBy: ["lens", "windowPlate"], fasteners: [], exit: [[0, 0, 2.6]],
    mat: { x: 4.6, z: 6.4, w: 7.1, d: 6.6, rx: FACE_UP },
  },
  {
    id: "selfTimer", name: "Self-timer lever", group: "Front", side: "windFront",
    about: "Winds the mechanical self-timer.",
    blockedBy: [], exit: [[0, 0, 2]],
    fasteners: [{ kind: "cap", at: [-3.13, 1.85, 2.1], axis: FRONT, radius: 0.42, model: "timerCap" }],
    mat: { x: 12, z: 11, w: 1.6, d: 2.6, rx: FACE_UP },
  },
  {
    id: "rewindSupport", name: "Rewind support plate", group: "Inside", side: "top",
    about: "Holds the rewind shaft and the film speed resistor.",
    blockedBy: ["topCover"], exit: [[0, 2.5, 0]],
    fasteners: [screw([4.05, 5.82, 0.85], UP, 0.35, 0.14), screw([4.05, 5.82, -0.85], UP, 0.35, 0.14), screw([6.29, 5.82, 0], UP, 0.35, 0.14)],
    mat: { x: 28, z: 28.5, w: 3.2, d: 3 },
  },
  {
    id: "flexCircuit", name: "Flexible circuit", group: "Inside", side: "top", parent: "frontUnit",
    about: "Nearly all the electronics, on a bendable sheet folded over the prism. The light meter cell hangs off its rear edge.",
    blockedBy: ["topCover"], exit: [[0, 3, 0]],
    fasteners: [
      screw([-2.25, 5.945, 1.0], UP, 0.3, 0.12), screw([-2.25, 5.945, -0.7], UP, 0.3, 0.12),
      screw([AXIS - 0.54, 7.36, -1.05], UP, 0.3, 0.09), screw([AXIS + 0.54, 7.36, -1.05], UP, 0.3, 0.09),
    ],
    mat: { x: 21.2, z: 25, w: 7.8, d: 3.2 },
  },
  {
    id: "prism", name: "Pentaprism", group: "Inside", side: "top", parent: "frontUnit",
    about: "The glass block that turns the mirror's image the right way round for your eye. A sprung clamp holds it down.",
    blockedBy: ["topCover", "flexCircuit"], exit: [[0, 3, 0]],
    fasteners: [screw([AXIS - 1.55, 6.17, -1.13], UP, 0.4, 0.13), screw([AXIS + 1.55, 6.17, -1.13], UP, 0.4, 0.13)],
    mat: { x: 28, z: 17, w: 4.2, d: 3.7 },
  },
  {
    id: "focusingScreen", name: "Focusing screen", group: "Inside", side: "front", parent: "frontUnit",
    about: "Where the image forms for focusing. It drops out through the lens mount, with no need to take off the top.",
    blockedBy: ["lens"], requires: ["frontUnit"], exit: [[0, -1.2, 0.5], [0, -1.7, 4.5]],
    fasteners: [screw([AXIS - 1, 4.86, 1.92], FRONT, 0.3, 0.09), screw([AXIS + 1, 4.86, 1.92], FRONT, 0.3, 0.09)],
    mat: { x: 28, z: 23, w: 4, d: 2.8 },
  },
  {
    id: "frontUnit", name: "Front and mirror unit", group: "Inside", side: "front",
    about: "Lens mount, mirror box, viewfinder and shutter, all in one piece.",
    blockedBy: ["topCover", "frontTrim", "rewindSupport", "leatherWind", "leatherRewind", "bottomPlate", "batteryBox", "resetSwitch", "lowerBoard"],
    exit: [[0, 0, 5]],
    fasteners: [screw([-4.2, 4.5, 1.4], FRONT, 0.5), screw([-4.2, 1.4, 1.4], FRONT, 0.5), screw([4.6, 1.4, 1.4], FRONT, 0.5), screw([4.6, 4.73, 1.4], FRONT, 0.5)],
    mat: { x: 24, z: 8, w: 9.8, d: 7.6, rx: FACE_DOWN },
  },
  {
    id: "shutter", name: "Shutter", group: "Inside", side: "back", parent: "frontUnit",
    about: "A Seiko unit with metal blades that travel vertically. Two screws from above, one from below and four soldered wires hold it.",
    blockedBy: ["frontUnit"], exit: [[0, 0, -3]],
    fasteners: [
      screw([AXIS - 2.05, 5.0, -0.95], UP, 0.3, 0.12), screw([AXIS + 2.05, 5.0, -0.95], UP, 0.3, 0.12), screw([-1.8, 1.3, -0.81], DOWN, 0.3, 0.12),
      { kind: "wire", at: [-2.21, 4.73, -0.63], axis: [-0.866, 0, -0.5], color: "#c8382e" },
      { kind: "wire", at: [-2.21, 4.43, -0.63], axis: [-0.866, 0, -0.5], color: "#9a9a96" },
      { kind: "wire", at: [-2.21, 4.13, -0.63], axis: [-0.866, 0, -0.5], color: "#7a4a2b" },
      { kind: "wire", at: [-2.21, 3.83, -0.63], axis: [-0.866, 0, -0.5], color: "#1b1b1b" },
    ],
    mat: { x: 20.4, z: 17, w: 6, d: 3.9, rx: FACE_DOWN },
  },
  {
    id: "batteryCover", name: "Battery cover", group: "Bottom", side: "bottom", parent: "bottomPlate",
    about: "Unscrews with a coin. Two small 1.5V silver-oxide cells sit behind it.",
    blockedBy: [], fasteners: [], exit: [[0, -1.8, 0]], twist: 3,
    mat: { x: 3, z: 26.3, w: 2, d: 2, round: true, rx: Math.PI },
  },
  {
    id: "bottomPlate", name: "Bottom plate", group: "Bottom", side: "bottom",
    about: "Covers the film transport and the lower circuit board. The tripod socket is in it.",
    blockedBy: [], exit: [[0, -2.5, 0]],
    fasteners: [screw([-6.5, 0.01, 0.15], DOWN, 0.4, 0.13, BLACK), screw([6.5, 0.01, -0.1], DOWN, 0.4, 0.13, BLACK)],
    mat: { x: 8, z: 20.8, w: 14, d: 3.5, rx: Math.PI },
  },
  {
    id: "batteryBox", name: "Battery compartment", group: "Bottom", side: "bottom",
    about: "Holds the cells and feeds power to the circuit.",
    blockedBy: ["bottomPlate"], exit: [[0, -2, 0]],
    fasteners: [screw([1.86, 0.5, 0.87], DOWN, 0.3, 0.12), screw([1.86, 0.5, -0.58], DOWN, 0.3, 0.12)],
    mat: { x: 7.3, z: 26.3, w: 2.6, d: 2.2, rx: Math.PI },
  },
  {
    id: "resetSwitch", name: "Reset switch", group: "Bottom", side: "bottom",
    about: "Closes each time you cock the shutter, readying the release circuit.",
    blockedBy: ["bottomPlate"], exit: [[0, -2, 0]],
    fasteners: [screw([-2.2, 0.44, 0], DOWN, 0.4, 0.12)],
    mat: { x: 11.7, z: 26.3, w: 1.8, d: 1.4, rx: Math.PI },
  },
  {
    id: "lowerBoard", name: "Lower circuit board", group: "Bottom", side: "bottom",
    about: "Drives the magnets that release the mirror and set the aperture.",
    blockedBy: ["bottomPlate"], exit: [[0, -2, 0]],
    fasteners: [screw([1.05, 0.7, 1.02], DOWN, 0.3, 0.13), screw([-0.94, 0.7, -0.89], DOWN, 0.3, 0.13)],
    mat: { x: 4.2, z: 31.8, w: 3.4, d: 2.7, rx: Math.PI },
  },
];

export const PART: Record<string, Part> = Object.fromEntries(PARTS.map(part => [part.id, part]));
export const BODY = { id: "body", name: "Body casting", about: "The metal frame everything else mounts to. It stays put." };
/** Depth of the strip on the mat, just below a part, where its fasteners rest. */
export const fastenerRow = (part: Part) => Math.max(1, ...part.fasteners.map(f => (f.model ? (f.radius ?? 0) * 2 + 0.1 : 0)));
export const fastenerId = (part: string, index: number) => `${part}#${index}`;
export const toolFor = (fastener: Fastener): ToolId =>
  fastener.kind === "screw" ? "driver" : fastener.kind === "wire" ? "iron" : "wrench";
