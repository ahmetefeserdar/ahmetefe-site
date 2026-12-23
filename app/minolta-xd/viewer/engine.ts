import * as THREE from "three";
import { BODY, PART, PARTS, fastenerId, fastenerRow, toolFor, type Fastener, type Part, type Side, type ToolId, type Vec3 } from "./data.ts";
import { MAT, TOOL_REST } from "./mat.ts";
import { buildFastener, buildPart, buildTool } from "./models.ts";
import { Moves } from "./moves.ts";
import type { Op } from "./plan.ts";

export const RIG = new THREE.Vector3(0, 12, -12);
const UP = new THREE.Vector3(0, 1, 0);
const LOOSE = 0.4; // Share of a move spent leaving the camera. The rest is the trip to the mat.
const HINGE = 0.28; // Share spent swinging, for the hinged back.

type Pose = { p: THREE.Vector3; q: THREE.Quaternion };
type Item = {
  id: string;
  object: THREE.Object3D;
  part: Part;
  fastener?: Fastener;
  home: Pose;
  mat: Pose;
  /** 0 is fitted, 1 is on the mat. The pose follows from this one number. */
  out: number;
};
type Clip = { item: Item; start: number; end: number; to: number; from?: number };
type ToolClip = { tool: ToolId; start: number; end: number; from: string | null; to: string | null; work?: 1 | -1 };
type Step = { op: Op; start: number; commit: number };

export type Snapshot = {
  out: ReadonlySet<string>;
  playing: boolean;
  paused: boolean;
  speed: number;
  step: Op | null;
  index: number;
  total: number;
  backOpen: boolean;
};
export type Focus = { side: Side; at?: THREE.Vector3 };

const vec = (v: Vec3) => new THREE.Vector3(...v);
const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const compose = (parent: Pose, local: Pose): Pose => ({
  p: local.p.clone().applyQuaternion(parent.q).add(parent.p),
  q: parent.q.clone().multiply(local.q),
});

export class Engine {
  root = new THREE.Group();
  moves: Moves;
  private onFocus: (focus: Focus) => void = () => {};
  private onDone: () => void = () => {};

  private items = new Map<string, Item>();
  private tools = new Map<ToolId, THREE.Object3D>();
  private body: THREE.Object3D;
  private clips: Clip[] = [];
  private toolClips: ToolClip[] = [];
  private steps: Step[] = [];
  private time = 0;
  private length = 0;
  private committed = 0;
  private focused = -1;
  private listeners = new Set<() => void>();
  private highlighted: string | null = null;
  private ghosts: ReadonlySet<string> = new Set();
  private snapshot: Snapshot = { out: new Set(), playing: false, paused: false, speed: 1, step: null, index: 0, total: 0, backOpen: false };

  constructor() {
    const body = buildPart("body");
    this.body = body.group;
    this.body.position.copy(body.home).add(RIG);
    this.register(this.body, BODY.id);

    for (const part of PARTS) {
      const { group, home } = buildPart(part.id);
      this.items.set(part.id, { id: part.id, object: group, part, home: { p: home, q: new THREE.Quaternion() }, mat: this.matPose(group, part), out: 0 });
      this.register(group, part.id);
      part.fasteners.forEach((fastener, i) => this.addFastener(part, fastener, i));
    }
    this.moves = new Moves(id => (id === BODY.id ? { object: body.group, home: body.home } : { object: this.items.get(id)!.object, home: this.items.get(id)!.home.p }));
    for (const item of this.items.values()) if (!item.fastener) item.object.traverse(child => (child.userData.partId = item.part.id));
    body.group.traverse(child => (child.userData.partId = BODY.id));
    for (const id of ["driver", "wrench", "iron"] as ToolId[]) {
      const tool = buildTool(id);
      this.tools.set(id, tool);
      this.root.add(tool);
    }
    this.pose();
  }

  // --- Setup ---------------------------------------------------------------

  private register(object: THREE.Object3D, partId: string) {
    object.traverse(child => (child.userData.partId = partId));
    this.root.add(object);
  }

  private addFastener(part: Part, fastener: Fastener, index: number) {
    const object = buildFastener(fastener);
    const upright = new THREE.Quaternion().setFromUnitVectors(UP, vec(fastener.axis));
    const { mat } = part;
    const lying = fastener.kind === "screw";
    // Fasteners line up along the near edge of their part's outline.
    const count = part.fasteners.length;
    const x = mat.x + (index - (count - 1) / 2) * (lying ? 0.95 : 1.2);
    const p = new THREE.Vector3(x, lying ? (fastener.radius ?? 0.17) : 0.01 - new THREE.Box3().setFromObject(object).min.y, MAT.z + mat.z + mat.d / 2 + fastenerRow(part) / 2);
    const q = lying ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2) : new THREE.Quaternion();
    const id = fastenerId(part.id, index);
    this.items.set(id, { id, object, part, fastener, home: { p: vec(fastener.at), q: upright }, mat: { p, q }, out: 0 });
    this.register(object, part.id);
  }

  /** Rests the part on the mat, centred on its outline. */
  private matPose(group: THREE.Object3D, part: Part): Pose {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), part.mat.rx ?? 0);
    group.quaternion.copy(q);
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group, true);
    const centre = box.getCenter(new THREE.Vector3());
    return { q, p: new THREE.Vector3(part.mat.x - centre.x, -box.min.y + 0.01, MAT.z + part.mat.z - centre.z) };
  }

  // --- Poses ---------------------------------------------------------------

  private homePose(item: Item): Pose {
    // A fastener sits wherever its part's mounting sits.
    const parent = item.part.parent && this.items.get(item.part.parent);
    if (!parent) return { p: item.home.p.clone().add(RIG), q: item.home.q.clone() };
    const base = this.itemPose(parent);
    return compose(base, { p: item.home.p.clone().sub(parent.home.p), q: item.home.q });
  }

  private itemPose(item: Item): Pose {
    const home = this.homePose(item);
    this.moves.carry(item.part.id, home, RIG);
    if (item.out <= 0) return home;
    const loose = clamp(item.out / LOOSE);
    const lifted = item.fastener ? this.liftFastener(item, home, loose) : this.liftPart(item, home, loose);
    if (item.out <= LOOSE || item.fastener?.kind === "wire") return lifted;

    const t = ease((item.out - LOOSE) / (1 - LOOSE));
    const start = lifted.p;
    const end = item.mat.p;
    // Fly over the camera when leaving from behind it, and low when leaving from below.
    const behind = clamp((RIG.z - 2 - start.z) / 3) * (Math.abs(start.x) < 9 ? 1 : 0.4);
    const control = new THREE.Vector3((start.x + end.x) / 2, Math.max(start.y, end.y) + 4 + behind * 16, start.z + (end.z - start.z) * 0.45);
    const p = start.clone().multiplyScalar((1 - t) ** 2).addScaledVector(control, 2 * t * (1 - t)).addScaledVector(end, t * t);
    return { p, q: lifted.q.slerp(item.mat.q, ease(clamp(t * 1.25))) };
  }

  private liftFastener(item: Item, home: Pose, loose: number): Pose {
    const { kind, length = 0.4 } = item.fastener!;
    const travel = kind === "wire" ? 0.35 : kind === "screw" ? length + 0.5 : 0.9;
    const axis = UP.clone().applyQuaternion(home.q);
    if (kind !== "wire") home.q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, loose * Math.PI * 7));
    home.p.addScaledVector(axis, loose * travel);
    return home;
  }

  private liftPart(item: Item, home: Pose, loose: number): Pose {
    const { part } = item;
    let along = loose;
    if (part.hinge) {
      const swing = clamp((loose * LOOSE) / HINGE);
      const turn = new THREE.Quaternion().setFromAxisAngle(UP, swing * part.hinge.angle);
      const pivot = vec(part.hinge.at).add(RIG);
      home.p.sub(pivot).applyQuaternion(turn).add(pivot);
      home.q.premultiply(turn);
      along = clamp((loose - HINGE / LOOSE) / (1 - HINGE / LOOSE));
    }
    // The first leg runs straight out, with any unscrewing done along the way.
    const frame = part.parent ? home.q.clone() : new THREE.Quaternion();
    if (part.twist) {
      const axis = vec(part.exit[0]).normalize();
      home.q.multiply(new THREE.Quaternion().setFromAxisAngle(axis, clamp(along * 1.6) * part.twist * Math.PI * 2));
      along = part.twist < 1 ? clamp((along - 0.45) / 0.55) : along * along;
    }
    const legs: Vec3[] = [[0, 0, 0], ...part.exit];
    const at = along * part.exit.length;
    const leg = Math.min(Math.floor(at), part.exit.length - 1);
    home.p.add(vec(legs[leg]).lerp(vec(legs[leg + 1]), at - leg).applyQuaternion(frame));
    return home;
  }

  /** Where a tool sits when resting (null) or touching a fastener or part. */
  private toolPose(tool: ToolId, at: string | null): Pose {
    if (!at) {
      const rest = TOOL_REST[tool];
      return { p: new THREE.Vector3(rest.x, 0.55, MAT.z + rest.z), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2) };
    }
    const item = this.items.get(at)!;
    const home = this.homePose(item);
    const axis = item.fastener ? UP.clone().applyQuaternion(home.q) : vec(item.part.exit[0]).normalize();
    const { p } = this.liftedOnly(item);
    return { p: p.addScaledVector(axis, 0.12), q: new THREE.Quaternion().setFromUnitVectors(UP, axis) };
  }

  private liftedOnly(item: Item): Pose {
    const home = this.homePose(item);
    const loose = clamp(item.out / LOOSE);
    return item.fastener ? this.liftFastener(item, home, loose) : this.liftPart(item, home, loose);
  }

  pose() {
    // The lens only turns while its release button is held in, and the rewind knob opens the back.
    const { out: lens } = this.items.get("lens")!;
    const { out: back } = this.items.get("back")!;
    if (this.steps.length || this.clips.length) this.moves.set({
      release: lens > 0 && lens < LOOSE ? Math.min(1, lens / 0.03, (LOOSE - lens) / 0.05) : 0,
      knobLift: back > 0 && back < 1 ? Math.sin(clamp((back / HINGE) * 1.2) * Math.PI) : 0,
    });
    this.moves.update();
    for (const item of this.items.values()) {
      const { p, q } = this.itemPose(item);
      item.object.position.copy(p);
      item.object.quaternion.copy(q);
    }
    for (const [id, object] of this.tools) {
      const clip = this.toolClips.findLast(c => c.tool === id && c.start <= this.time);
      const t = clip ? clamp((this.time - clip.start) / (clip.end - clip.start)) : 1;
      const to = this.toolPose(id, clip ? clip.to : null);
      if (clip && t < 1 && !clip.work) {
        const from = this.toolPose(id, clip.from);
        const u = ease(t);
        const outward = UP.clone().applyQuaternion(from.q).add(UP.clone().applyQuaternion(to.q));
        if (!clip.from || !clip.to) outward.set(0, 5, 0);
        to.p.lerpVectors(from.p, to.p, u).addScaledVector(outward, Math.sin(Math.PI * u) * 0.7);
        to.q.copy(from.q.slerp(to.q, u));
      } else if (clip?.work && id !== "iron") {
        to.q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, clip.work * t * Math.PI * 7));
      }
      object.position.copy(to.p);
      object.quaternion.copy(to.q);
      if (id === "wrench") this.gripWrench(object, clip?.to ?? clip?.from);
    }
  }

  /** Slides the wrench's two arms out to the ring it is turning. */
  private gripWrench(wrench: THREE.Object3D, at?: string | null) {
    const radius = (at && this.items.get(at)?.fastener?.radius) || 0.58;
    for (const child of wrench.children) if (child.userData.arm) child.position.x = child.userData.arm * radius * 0.85;
  }

  // --- Timeline ------------------------------------------------------------

  play(ops: Op[], instant = false) {
    if (!ops.length || this.snapshot.playing) return;
    this.reset();
    let start = 0;
    let holding: { tool: ToolId; at: string } | null = null;
    let toolFree = 0;
    const landed = new Map<string, number>();

    const release = (time: number) => {
      if (!holding) return;
      this.toolClips.push({ tool: holding.tool, start: time, end: time + 0.6, from: holding.at, to: null });
      holding = null;
    };
    const work = (tool: ToolId, id: string, ready: number, duration: number, direction: 1 | -1) => {
      let at = Math.max(ready, toolFree);
      if (holding && holding.tool !== tool) release(at);
      const approach = holding ? 0.28 : 0.6;
      this.toolClips.push({ tool, start: at, end: at + approach, from: holding?.at ?? null, to: id });
      at += approach;
      this.toolClips.push({ tool, start: at, end: at + duration, from: id, to: id, work: direction });
      holding = { tool, at: id };
      toolFree = at + duration;
      return at;
    };

    for (const op of ops) {
      const item = this.items.get(op.id)!;
      const { part } = item;
      if (part.parent) start = Math.max(start, landed.get(part.parent) ?? 0);
      const opStart = start;
      const usesTool = part.tool || part.fasteners.length > 0;
      if (!usesTool) release(start);

      if (op.type === "remove") {
        part.fasteners.forEach((fastener, i) => {
          const screw = this.items.get(fastenerId(part.id, i))!;
          const at = work(toolFor(fastener), screw.id, start, 0.42, -1);
          this.clips.push({ item: screw, start: at, end: at + 0.42, to: LOOSE });
          if (fastener.kind !== "wire") this.clips.push({ item: screw, start: at + 0.42, end: at + 1.02, to: 1 });
          start = at + 0.42;
        });
        if (part.fasteners.length) release(start);
        if (part.tool) start = work(part.tool, part.id, start, 0.5, -1);
        const slow = part.hinge ? 1.5 : part.id === "frontUnit" || part.twist ? 1.2 : 1;
        this.clips.push({ item, start, end: start + 0.5 * slow, to: LOOSE }, { item, start: start + 0.5 * slow, end: start + 0.5 * slow + 0.75, to: 1 });
        if (part.tool) release(start + 0.5);
        landed.set(part.id, start + 0.5 * slow + 0.75);
        start += 0.5 * slow + 0.1;
      } else {
        const slow = part.hinge ? 1.5 : 1;
        this.clips.push({ item, start, end: start + 0.7, to: LOOSE });
        start += 0.7;
        if (part.tool) start = work(part.tool, part.id, start, 0.5, 1);
        this.clips.push({ item, start, end: start + 0.5 * slow, to: 0 });
        start += 0.5 * slow;
        if (part.tool) release(start);
        part.fasteners.forEach((fastener, i) => {
          const screw = this.items.get(fastenerId(part.id, i))!;
          if (fastener.kind !== "wire") this.clips.push({ item: screw, start: start - 0.3, end: start + 0.3, to: LOOSE });
          const at = work(toolFor(fastener), screw.id, fastener.kind === "wire" ? start : start + 0.05, 0.42, 1);
          this.clips.push({ item: screw, start: at, end: at + 0.42, to: 0 });
          start = at + 0.42;
        });
        if (part.fasteners.length) release(start);
        landed.set(part.id, start);
      }
      this.steps.push({ op, start: opStart, commit: start });
    }
    release(Math.max(start, toolFree));
    this.length = Math.max(...this.clips.map(c => c.end), ...this.toolClips.map(c => c.end));
    this.clips.sort((a, b) => a.start - b.start);
    // A long chain plays faster, so reaching the shutter stays quick.
    this.update({ playing: true, paused: false, speed: ops.length > 6 ? 2 : 1, step: ops[0], index: 0, total: ops.length, backOpen: false });
    if (instant) this.skip();
  }

  /** Swings the back open or shut without taking it off. */
  swingBack(open: boolean) {
    if (this.snapshot.playing || this.snapshot.out.has("back")) return;
    this.reset();
    this.clips = [{ item: this.items.get("back")!, start: 0, end: 0.9, to: open ? HINGE : 0 }];
    this.length = 0.9;
    this.update({ backOpen: open });
    if (open) this.onFocus({ side: "back" });
  }

  private reset() {
    this.clips = [];
    this.toolClips = [];
    this.steps = [];
    this.time = this.length = this.committed = 0;
    this.focused = -1;
  }

  tick(delta: number) {
    if (this.time >= this.length || this.snapshot.paused) return;
    this.advance(this.time + Math.min(delta, 0.1) * this.snapshot.speed);
  }

  private advance(time: number) {
    this.time = time;
    for (const clip of this.clips) {
      if (clip.start > time) break;
      clip.from ??= clip.item.out;
      if (clip.from === clip.to) continue;
      const t = clamp((time - clip.start) / (clip.end - clip.start));
      // Leaving the camera and flying to the mat join up, so only the outer ends ease.
      clip.item.out = clip.from + (clip.to - clip.from) * (clip.item.fastener ? t : ease(t));
      if (t === 1) clip.from = clip.to;
    }

    let { out } = this.snapshot;
    while (this.committed < this.steps.length && this.steps[this.committed].commit <= time) {
      const { op } = this.steps[this.committed++];
      out = new Set(out);
      if (op.type === "remove") (out as Set<string>).add(op.id);
      else (out as Set<string>).delete(op.id);
    }
    const index = this.steps.findLastIndex(step => step.start <= time);
    if (index > this.focused) {
      this.focused = index;
      const { op } = this.steps[index];
      const parent = PART[op.id].parent;
      const at = parent && out.has(parent) ? this.items.get(parent)!.mat.p : undefined;
      this.onFocus({ side: PART[op.id].side, at });
    }
    const finished = time >= this.length;
    const step = this.steps[index]?.op ?? null;
    if (out !== this.snapshot.out || step !== this.snapshot.step || (finished && this.snapshot.playing))
      this.update({ out, step: finished ? null : step, index: Math.max(0, index), playing: this.steps.length > 0 && !finished });
    this.pose();
    if (finished && this.steps.length) this.onDone();
  }

  skip = () => this.advance(this.length);
  setPaused = (paused: boolean) => this.update({ paused });
  setSpeed = (speed: number) => this.update({ speed });

  // --- Highlighting --------------------------------------------------------

  /** Lights up a part. Anything in `ghosts` turns see-through so hidden parts show. */
  highlight(id: string | null, ghosts: ReadonlySet<string> = new Set()) {
    if (id === this.highlighted && ghosts === this.ghosts) return;
    this.highlighted = id;
    this.ghosts = ghosts;
    const paint = (object: THREE.Object3D, partId: string) => {
      const lit = partId === id && partId !== BODY.id;
      const ghost = ghosts.has(partId);
      object.traverse(child => {
        if (!(child instanceof THREE.Mesh)) return;
        const material = child.material as THREE.MeshStandardMaterial;
        material.userData.printed ??= material.transparent;
        material.userData.opacity ??= material.opacity;
        material.userData.solid ??= material.depthWrite;
        material.emissive.set(lit ? "#ef6645" : "#000000");
        material.emissiveIntensity = lit ? 0.55 : 0;
        const transparent = ghost || material.userData.printed;
        if (material.transparent !== transparent) {
          material.transparent = transparent;
          material.needsUpdate = true;
        }
        material.opacity = ghost ? 0.1 : material.userData.opacity;
        material.depthWrite = !ghost && material.userData.solid;
        child.castShadow = !ghost && !material.userData.printed;
      });
    };
    paint(this.body, BODY.id);
    for (const item of this.items.values()) paint(item.object, item.part.id);
  }

  /** Lets the page move its camera with the work. */
  follow(onFocus: (focus: Focus) => void, onDone: () => void) {
    this.onFocus = onFocus;
    this.onDone = onDone;
  }

  /**
   * Fades parts for the shooting section's see-through view, where 1 is solid. The mirror,
   * aperture blades and curtains always stay solid, since they do the work.
   */
  fade(level: (partId: string) => number) {
    const kept = (object: THREE.Object3D | null): boolean => !!object && (["mirror", "iris", "curtains"].includes(object.name) || kept(object.parent));
    const apply = (root: THREE.Object3D, amount: number) => root.traverse(child => {
      if (!(child instanceof THREE.Mesh) || kept(child)) return;
      const material = child.material as THREE.MeshPhysicalMaterial;
      const { userData } = material;
      userData.printed ??= material.transparent;
      userData.opacity ??= material.opacity;
      userData.solid ??= material.depthWrite;
      const transparent = amount < 0.999 || userData.printed;
      if (material.transparent !== transparent) {
        material.transparent = transparent;
        material.needsUpdate = true;
      }
      material.opacity = userData.opacity * amount;
      material.depthWrite = amount > 0.6 && userData.solid;
      child.visible = amount > 0.005;
      child.castShadow = amount > 0.6 && !userData.printed;
    });
    apply(this.body, level(BODY.id));
    for (const item of this.items.values()) apply(item.object, level(item.part.id));
  }

  /** Opens the back by hand: 0 is shut, 1 is wide open. */
  setBack(open: number) {
    this.reset();
    this.items.get("back")!.out = open * HINGE;
  }

  /** Shows or hides the tools, which only belong to the repair mat. */
  showTools(on: boolean) {
    for (const tool of this.tools.values()) tool.visible = on;
  }

  // --- State for React -----------------------------------------------------

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  getSnapshot = () => this.snapshot;
  private update(patch: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach(listener => listener());
  }

  dispose() {
    this.root.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return;
      child.geometry.dispose();
      const material = child.material as THREE.MeshStandardMaterial;
      material.map?.dispose();
      material.dispose();
    });
  }
}
