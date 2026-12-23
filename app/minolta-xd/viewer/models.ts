// Every shape, in the camera's own frame (see data.ts). Parts come from xd.glb, written by
// modeling/build.py. Screws, wires and tools are simple enough to make here.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { type Fastener, type ToolId } from "./data.ts";
import { finish as finishFor } from "./materials.ts";

type Point = [number, number];

const models = new Map<string, THREE.Object3D>();

/** Fetches the realistic parts. Must finish before anything is built. */
export async function loadModels() {
  if (models.size) return;
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL("./xd.glb", import.meta.url).href);
  for (const model of scene.children) models.set(model.name, model);
}

/** A copy of a model with its own materials, so parts can light up one at a time. */
function copyModel(id: string) {
  const copy = models.get(id)!.clone();
  copy.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    const from = child.material as THREE.MeshStandardMaterial;
    const material = finishFor(from.name, from);
    child.material = material;
    child.castShadow = !material.transparent;
    child.receiveShadow = true;
  });
  return copy;
}

type Finish = "black" | "plastic" | "chrome" | "steel" | "brass";

/** Collects meshes for one part and shares one material per finish within it. */
class Builder {
  group = new THREE.Group();
  private finishes = new Map<Finish, THREE.Material>();

  add(geometry: THREE.BufferGeometry, finish: Finish, x = 0, y = 0, z = 0) {
    let found = this.finishes.get(finish);
    if (!found) this.finishes.set(finish, (found = finishFor(finish)));
    const mesh = new THREE.Mesh(geometry, found);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  box(finish: Finish, [w, h, d]: [number, number, number], [x, y, z]: [number, number, number], radius = 0.06) {
    const r = Math.min(radius, w / 2.1, h / 2.1, d / 2.1);
    return this.add(new RoundedBoxGeometry(w, h, d, 3, r), finish, x, y, z);
  }

  /** Cylinder from `from` to `to` along y or z. */
  cylinder(finish: Finish, radius: number, axis: "y" | "z", from: number, to: number, [a, b]: Point, top = radius) {
    const geometry = new THREE.CylinderGeometry(top, radius, to - from, 56);
    const middle = (from + to) / 2;
    if (axis === "z") return this.add(geometry.rotateX(Math.PI / 2), finish, a, b, middle);
    return this.add(geometry, finish, a, middle, b);
  }

  /** Extrudes an outline. `flat` outlines are x/z and rise in y, others are x/y and grow in z. */
  extrude(finish: Finish, shape: THREE.Shape, depth: number, at: number, flat = false, bevel = 0) {
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: depth - bevel * 2, curveSegments: 40, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3,
    });
    geometry.translate(0, 0, bevel);
    if (flat) return this.add(geometry.rotateX(-Math.PI / 2), finish, 0, at, 0);
    return this.add(geometry, finish, 0, 0, at);
  }

  knurled(finish: Finish, radius: number, axis: "y" | "z", from: number, to: number, [a, b]: Point, teeth = 60) {
    const shape = new THREE.Shape();
    for (let i = 0; i < teeth * 2; i++) {
      const angle = (i / (teeth * 2)) * Math.PI * 2;
      const r = i % 2 ? radius : radius - 0.05;
      if (i) shape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      else shape.moveTo(r, 0);
    }
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false });
    if (axis === "y") return this.add(geometry.rotateX(-Math.PI / 2), finish, a, from, b);
    return this.add(geometry, finish, a, b, from);
  }

}

const hole = (x: number, y: number, r: number) => new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true);
const cut = (shape: THREE.Shape, ...holes: THREE.Path[]) => (shape.holes.push(...holes), shape);
const disc = (x: number, y: number, r: number) => new THREE.Shape().absarc(x, y, r, 0, Math.PI * 2, false);

/** Builds a part with its origin at its centre. `home` is that centre in the camera's frame. */
export function buildPart(id: string) {
  const builder = new Builder();
  // A part's moving pieces are separate models, named after it: "lens_aperture".
  for (const name of models.keys()) if (name.split("_")[0] === id) builder.group.add(copyModel(name));
  const home = new THREE.Box3().setFromObject(builder.group).getCenter(new THREE.Vector3());
  for (const child of builder.group.children) child.position.sub(home);
  return { group: builder.group, home };
}

/** Fasteners point along +y, with the seat of the head at the origin. */
export function buildFastener({ kind, radius = 0.17, length = 0.4, color, model, at, axis }: Fastener) {
  const b = new Builder();
  if (model) {
    const mesh = copyModel(model);
    mesh.position.set(-at[0], -at[1], -at[2]);
    // Models stand as they do in the camera, so turn them upright first.
    const upright = new THREE.Group().add(mesh);
    upright.quaternion.setFromUnitVectors(new THREE.Vector3(...axis), new THREE.Vector3(0, 1, 0));
    b.group.add(upright);
    return b.group;
  }
  if (kind === "screw") {
    // The cross is a real recess with a dark floor.
    const [arm, half, top] = [radius * 0.62, radius * 0.12, radius * 0.38];
    const cross = new THREE.Path([[-half, -arm], [half, -arm], [half, -half], [arm, -half], [arm, half], [half, half], [half, arm], [-half, arm], [-half, half], [-arm, half], [-arm, -half], [-half, -half]].map(([u, v]) => new THREE.Vector2(u, v))).closePath() as THREE.Path;
    const head = b.extrude("chrome", cut(disc(0, 0, radius), cross), top + 0.06, -0.06, true, radius * 0.1);
    b.cylinder("plastic", radius * 0.8, "y", -0.08, top - radius * 0.34, [0, 0]);
    if (color) (head.material as THREE.MeshPhysicalMaterial).setValues({ color, metalness: 0.3, roughness: 0.4 });
    b.cylinder("steel", radius * 0.5, "y", -length, 0, [0, 0]);
  } else if (kind === "wire") {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.03, 0), new THREE.Vector3(-0.3, 0.04, 0), new THREE.Vector3(-0.6, 0, 0)]);
    const mesh = b.add(new THREE.TubeGeometry(curve, 16, 0.04, 8), "plastic");
    (mesh.material as THREE.MeshPhysicalMaterial).color.set(color ?? "#c8382e");
  } else {
    b.extrude(kind === "ring" ? "chrome" : "black", kind === "ring" ? cut(disc(0, 0, radius), hole(0, 0, radius * 0.55)) : disc(0, 0, radius), 0.13, 0, true, 0.02);
    b.cylinder("steel", radius * 0.5, "y", -0.25, 0.08, [0, 0]);
  }
  return b.group;
}

/** Tools point along -y, with the tip at the origin and the handle above. */
export function buildTool(id: ToolId) {
  const b = new Builder();
  if (id === "driver") {
    b.cylinder("steel", 0.06, "y", 0, 0.5, [0, 0], 0.13);
    b.cylinder("steel", 0.13, "y", 0.5, 5, [0, 0]);
    b.knurled("plastic", 0.42, "y", 5, 9, [0, 0], 14);
    b.cylinder("brass", 0.44, "y", 8.2, 8.5, [0, 0]);
    b.cylinder("steel", 0.36, "y", 9, 9.3, [0, 0]);
  } else if (id === "wrench") {
    for (const x of [-0.34, 0.34]) {
      b.cylinder("steel", 0.05, "y", 0, 1.2, [x, 0], 0.1).userData.arm = Math.sign(x);
      b.box("steel", [0.26, 4.2, 0.26], [x, 3.2, 0], 0.05).userData.arm = Math.sign(x);
    }
    b.box("steel", [1.6, 0.36, 0.4], [0, 3.6, 0], 0.08);
    b.cylinder("brass", 0.24, "y", 3.4, 3.8, [0, 0.3]);
  } else {
    b.cylinder("brass", 0.03, "y", 0, 0.9, [0, 0], 0.14);
    b.cylinder("steel", 0.2, "y", 0.9, 3.8, [0, 0]);
    b.cylinder("plastic", 0.44, "y", 3.8, 8.4, [0, 0], 0.36);
    b.cylinder("plastic", 0.6, "y", 3.7, 3.9, [0, 0]);
  }
  return b.group;
}
