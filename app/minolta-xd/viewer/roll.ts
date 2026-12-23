// The film itself: a cassette, and a strip that grows out of it along its path through
// the camera, round the sprocket and onto the take-up spool.
import * as THREE from "three";
import type { Film } from "./film.ts";
import { canvasTexture, finish } from "./materials.ts";

const [BOTTOM, HEIGHT] = [1.45, 3.5];
const HOME = new THREE.Vector3(5.17, 0, -0.1);
const FILM_Z = -1.362;
const STEPS = 420;
/** Strip length, in cm, from the cassette's mouth to the spool. */
export const TO_SPOOL = 10.5;

/** Path seen from above, as x and z, sampled by length. */
const path = (() => {
  const points: THREE.Vector2[] = [];
  const add = (x: number, z: number) => points.push(new THREE.Vector2(x, z));
  const curve = new THREE.CatmullRomCurve3([[4.45, -1.12], [4.15, -1.3], [3.7, FILM_Z], [2, FILM_Z], [-1, FILM_Z], [-2.9, FILM_Z], [-3.45, -1.33], [-4.2, -1.28], [-5.35, -1.23]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
  curve.getSpacedPoints(160).forEach(p => add(p.x, p.z));
  for (let a = 0.05; a < Math.PI * 14; a += 0.08) {
    const r = 0.78 - a * 0.0012;
    add(-5.35 - r * Math.sin(a), -0.45 - r * Math.cos(a));
  }
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  return { points, lengths };
})();

function along(length: number) {
  const { points, lengths } = path;
  let [low, high] = [0, lengths.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (lengths[middle] <= length) low = middle;
    else high = middle;
  }
  const t = Math.min(1, (length - lengths[low]) / (lengths[high] - lengths[low]));
  return points[low].clone().lerp(points[high], t);
}

export class Roll {
  group = new THREE.Group();
  private cassette = new THREE.Group();
  private strip: THREE.Mesh<THREE.BufferGeometry, THREE.Material[]>;
  private out = -1;

  constructor(film: Film) {
    const label = canvasTexture(1024, 560, ctx => {
      const [body, band, ink] = film.roll;
      ctx.fillStyle = body;
      ctx.fillRect(0, 0, 1024, 560);
      ctx.fillStyle = band;
      ctx.fillRect(0, 0, 1024, 92);
      ctx.fillRect(0, 440, 1024, 24);
      for (const x of [256, 768]) {
        ctx.save();
        ctx.translate(x, 320);
        ctx.fillStyle = ink;
        ctx.textAlign = "center";
        ctx.font = '700 88px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
        ctx.fillText(film.label.replace(/ \d+$/, ""), 0, -80, 380);
        ctx.font = '700 150px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
        ctx.fillText(String(film.iso), 0, 70);
        ctx.fillStyle = "#fff";
        ctx.font = '600 44px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
        ctx.fillText("36 exposures", 0, -260);
        ctx.restore();
      }
    });
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, y = 0, x = 0, z = 0) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      this.cassette.add(mesh);
      return mesh;
    };
    const tin = finish("satin");
    const tube = new THREE.MeshPhysicalMaterial({ map: label, metalness: 0.35, roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.2 });
    add(new THREE.CylinderGeometry(1.2, 1.2, 4.02, 72, 1, true), tube, 3.2);
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(1.24, 1.24, 0.14, 72), tin, 3.2 + s * 2.02);
      add(new THREE.CylinderGeometry(0.98, 1.05, 0.05, 72), tin, 3.2 + s * 2.1);
    }
    const plastic = finish("plastic");
    add(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 32), plastic, 1.05);
    add(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 32), plastic, 5.32);
    // The felt lined mouth the film slides out of.
    const mouth = add(new THREE.BoxGeometry(0.62, 3.98, 0.2), tube, 3.2, -0.86, -0.86);
    mouth.rotation.y = 0.5;
    const felt = add(new THREE.BoxGeometry(0.05, 3.9, 0.12), finish("foam"), 3.2, -1.13, -1.0);
    felt.rotation.y = 0.5;
    this.cassette.position.copy(HOME);

    const holes = canvasTexture(76, 560, ctx => {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, 76, 560);
      ctx.fillStyle = "#000";
      for (const y of [32, 560 - 32 - 45]) {
        ctx.beginPath();
        ctx.roundRect(22, y, 32, 45, 8);
        ctx.fill();
      }
    });
    holes.wrapS = THREE.RepeatWrapping;
    holes.colorSpace = THREE.NoColorSpace;
    const side = (color: string, roughness: number, facing: THREE.Side) =>
      new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0, clearcoat: 0.3, clearcoatRoughness: roughness, alphaMap: holes, alphaTest: 0.5, side: facing });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 6), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 4), 2));
    const index: number[] = [];
    for (let i = 0; i < STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geometry.setIndex([...index, ...index]);
    geometry.addGroup(0, index.length, 0);
    geometry.addGroup(index.length, index.length, 1);
    // One face is the dull emulsion, towards the lens. The other is the glossy base.
    this.strip = new THREE.Mesh(geometry, [side(film.emulsion, 0.55, THREE.FrontSide), side(film.base, 0.22, THREE.BackSide)]);
    this.strip.castShadow = this.strip.receiveShadow = true;
    this.strip.frustumCulled = false;
    this.group.add(this.cassette, this.strip);
    this.pull(1.2);
  }

  /** Places the cassette, as an offset from its seat, and tilts it. */
  place(offset: THREE.Vector3, tilt: number) {
    this.group.position.copy(offset);
    this.group.rotation.z = tilt;
  }

  /** Draws `length` cm of film out of the cassette. */
  pull(length: number) {
    if (length === this.out) return;
    this.out = length;
    this.strip.visible = length > 0.02;
    const position = this.strip.geometry.getAttribute("position") as THREE.BufferAttribute;
    const uv = this.strip.geometry.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i <= STEPS; i++) {
      const at = (length * i) / STEPS;
      const { x, y: z } = along(at);
      const fromTip = length - at;
      // The leader is cut to half width so it fits the spool.
      const top = 0.52 + 0.48 * THREE.MathUtils.smoothstep(fromTip, 3.6, 5.2);
      position.setXYZ(i * 2, x, BOTTOM, z);
      position.setXYZ(i * 2 + 1, x, BOTTOM + HEIGHT * top, z);
      uv.setXY(i * 2, fromTip / 0.475, 0);
      uv.setXY(i * 2 + 1, fromTip / 0.475, top);
    }
    position.needsUpdate = uv.needsUpdate = true;
    this.strip.geometry.computeVertexNormals();
  }

  /** Fades the cassette, but never the film. */
  fade(amount: number) {
    this.cassette.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return;
      const material = child.material as THREE.Material;
      if (material.transparent !== amount < 0.999) material.needsUpdate = true;
      material.transparent = amount < 0.999;
      material.opacity = amount;
      material.depthWrite = amount > 0.6;
      child.castShadow = amount > 0.6;
    });
  }

  dispose() {
    this.group.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return;
      child.geometry.dispose();
      for (const material of [child.material].flat() as THREE.MeshPhysicalMaterial[]) {
        material.map?.dispose();
        material.alphaMap?.dispose();
        material.dispose();
      }
    });
    this.group.removeFromParent();
  }
}
