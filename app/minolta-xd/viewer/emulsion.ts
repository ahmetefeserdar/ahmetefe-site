// A block cut out of the film and magnified a few thousand times. Light hits silver
// halide crystals, leaves specks of silver on them, and the developer does the rest.
import * as THREE from "three";
import type { Film } from "./film.ts";
import { canvasTexture } from "./materials.ts";

export const EMULSION_AT = new THREE.Vector3(0, -400, 0);
const [WIDTH, DEPTH] = [13, 10];

type Layer = { name: string; height: number; tint: string; opacity: number; /** Colour of light it catches, and the dye it makes. */ light?: string; dye?: string };
const COLOR_LAYERS: Layer[] = [
  { name: "Protective coat", height: 0.7, tint: "#ffffff", opacity: 0.1 },
  { name: "Catches blue|makes yellow", height: 3, tint: "#cfd6ff", opacity: 0.09, light: "#5c86ff", dye: "#f5cf1d" },
  { name: "Yellow filter", height: 0.6, tint: "#f3d24a", opacity: 0.3 },
  { name: "Catches green|makes magenta", height: 3, tint: "#cfeccf", opacity: 0.09, light: "#4fe07a", dye: "#d92a8c" },
  { name: "Catches red|makes cyan", height: 3, tint: "#f0cfcf", opacity: 0.09, light: "#ff6a4d", dye: "#1fa9d6" },
  { name: "Stops stray light", height: 0.8, tint: "#4b4038", opacity: 0.6 },
  { name: "Plastic base", height: 4, tint: "#c9a27c", opacity: 0.16 },
];
const GREY_LAYERS: Layer[] = [
  { name: "Protective coat", height: 0.7, tint: "#ffffff", opacity: 0.1 },
  { name: "Emulsion|silver halide in gelatin", height: 8.4, tint: "#e6e2d6", opacity: 0.09, light: "#fff3d6" },
  { name: "Plastic base|stops stray light", height: 5.4, tint: "#8f93a3", opacity: 0.22 },
];

type Crystal = { at: THREE.Vector3; turn: THREE.Quaternion; size: number; layer: Layer; /** When light hits it, 0 to 1, or never. */ hit: number; luck: number };

export type Chemistry = { light: number; develop: number; dye: number; fix: number };

export class Emulsion {
  group = new THREE.Group();
  /** Share of crystals that caught enough light. */
  readonly share: number;
  private crystals: Crystal[] = [];
  private strays: { x: number; z: number; end: number; hit: number; tint: string }[] = [];
  private top = 0;
  private halide: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  private specks: THREE.InstancedMesh;
  private silver: THREE.InstancedMesh;
  private clouds: THREE.InstancedMesh | null = null;
  private photons: THREE.InstancedMesh;

  constructor(private film: Film, stops: number) {
    this.share = THREE.MathUtils.clamp(0.42 + stops * 0.11, 0.03, 0.94);
    this.group.position.copy(EMULSION_AT);
    // Built with the lens side up, then laid over: light enters from the left, as in the camera.
    this.group.rotation.z = Math.PI / 2;
    let seed = 23;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const layers = film.color ? COLOR_LAYERS : GREY_LAYERS;
    let y = (this.top = layers.reduce((sum, layer) => sum + layer.height, 0) / 2);

    for (const layer of layers) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(WIDTH, layer.height - 0.05, DEPTH), new THREE.MeshPhysicalMaterial({ color: layer.tint, transparent: true, opacity: layer.opacity, roughness: 0.12, depthWrite: false }));
      slab.position.y = y - layer.height / 2;
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(slab.geometry), new THREE.LineBasicMaterial({ color: layer.tint, transparent: true, opacity: 0.35 }));
      slab.add(edges);
      // Names stand above the block. Thin layers get a taller stem, so names never touch.
      const thin = layer.height < 1;
      const lift = WIDTH / 2 + (thin ? 2.5 : 0.95);
      const label = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.2), new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false, toneMapped: false,
        map: canvasTexture(920, 240, ctx => {
          ctx.font = '600 80px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
          ctx.fillStyle = "#f7f1e4";
          ctx.textBaseline = "middle";
          ctx.textAlign = "center";
          layer.name.split("|").forEach((line, k, all) => ctx.fillText(line, 460, 120 + (k - (all.length - 1) / 2) * 96));
        }),
      }));
      label.position.set(lift, slab.position.y, 0);
      label.rotation.z = -Math.PI / 2;
      this.group.add(label);
      if (thin) {
        const stem = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(WIDTH / 2 + 0.1, slab.position.y, 0), new THREE.Vector3(lift - 0.5, slab.position.y, 0)]);
        this.group.add(new THREE.LineSegments(stem, new THREE.LineBasicMaterial({ color: "#f7f1e4", transparent: true, opacity: 0.5 })));
      }
      this.group.add(slab);

      if (layer.light) {
        const many = Math.round(layer.height * 24);
        for (let i = 0; i < many; i++) {
          this.crystals.push({
            at: new THREE.Vector3((random() - 0.5) * (WIDTH - 1.4), y - 0.4 - random() * (layer.height - 0.8), (random() - 0.5) * (DEPTH - 1.2)),
            // Flat crystals settle roughly parallel to the film.
            turn: new THREE.Quaternion().setFromEuler(film.color ? new THREE.Euler((random() - 0.5) * 0.7, random() * 6, (random() - 0.5) * 0.7) : new THREE.Euler(random() * 6, random() * 6, random() * 6)),
            size: film.color ? 0.34 + random() * 0.26 : 0.2 + random() ** 2 * 0.5,
            layer, hit: random() < this.share ? 0.08 + random() * 0.86 : 9, luck: random(),
          });
        }
      }
      y -= layer.height;
    }
    const floor = -this.top + layers.at(-1)!.height + (film.color ? 0.5 : -1);
    for (let i = 0; i < 26; i++) this.strays.push({ x: (random() - 0.5) * (WIDTH - 2), z: (random() - 0.5) * (DEPTH - 2), end: floor, hit: random(), tint: film.color ? ["#5c86ff", "#4fe07a", "#ff6a4d"][i % 3] : "#fff3d6" });

    const count = this.crystals.length;
    const make = (geometry: THREE.BufferGeometry, material: THREE.Material, amount = count) => {
      const mesh = new THREE.InstancedMesh(geometry, material, amount);
      mesh.frustumCulled = false;
      mesh.setColorAt(0, new THREE.Color());
      this.group.add(mesh);
      return mesh;
    };
    const crystal = film.color ? new THREE.CylinderGeometry(1, 1, 0.24, 6) : new THREE.OctahedronGeometry(1, 0);
    this.halide = make(crystal, new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, flatShading: true, transparent: true, opacity: 0.88 })) as typeof this.halide;
    this.specks = make(new THREE.IcosahedronGeometry(0.1, 1), new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.25, emissive: "#ffcf87", emissiveIntensity: 0.7 }));
    // Developed silver grows as a tangle of threads.
    this.silver = make(new THREE.TorusKnotGeometry(0.62, 0.11, 90, 5, 3, 7), new THREE.MeshStandardMaterial({ metalness: 0.85, roughness: 0.42 }));
    if (film.color) this.clouds = make(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.42, roughness: 0.7, depthWrite: false }));
    this.photons = make(new THREE.CapsuleGeometry(0.045, 1.5, 3, 8), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), count + this.strays.length);

    const back = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 16), new THREE.MeshBasicMaterial({ color: "#12100e", side: THREE.BackSide }));
    this.group.add(back);
    this.update({ light: 0, develop: 0, dye: 0, fix: 0 });
  }

  update({ light, develop, dye, fix }: Chemistry) {
    const matrix = new THREE.Matrix4();
    const size = new THREE.Vector3();
    const tint = new THREE.Color();
    const at = new THREE.Vector3();
    const still = new THREE.Quaternion();
    const ramp = (value: number, luck: number) => THREE.MathUtils.smoothstep(value * 1.6 - luck * 0.6, 0, 1);
    let flying = 0;
    const fly = (x: number, end: number, z: number, hit: number, color: string) => {
      const gone = (light - hit + 0.09) / 0.09;
      if (gone <= 0 || gone >= 1) return;
      this.photons.setMatrixAt(flying, matrix.compose(at.set(x, THREE.MathUtils.lerp(this.top + 16, end, gone), z), still, size.setScalar(1)));
      this.photons.setColorAt(flying++, tint.set(color));
    };

    this.crystals.forEach((crystal, i) => {
      const struck = light >= crystal.hit;
      const grown = struck ? ramp(develop, crystal.luck) : 0;
      const cleared = ramp(fix, crystal.luck);
      const whole = (1 - grown) * (struck ? 1 : 1 - cleared);
      this.halide.setMatrixAt(i, matrix.compose(crystal.at, crystal.turn, size.setScalar(Math.max(1e-4, crystal.size * whole))));
      const flash = struck ? Math.max(0, 1 - (light - crystal.hit) / 0.07) * (develop > 0 ? 0 : 1) : 0;
      this.halide.setColorAt(i, tint.set("#e9dfb4").lerp(new THREE.Color(crystal.layer.light), flash).multiplyScalar(1 + flash * 2.5));
      at.set(0.86, this.film.color ? 0.13 : 0.1, 0).multiplyScalar(crystal.size).applyQuaternion(crystal.turn).add(crystal.at);
      this.specks.setMatrixAt(i, matrix.compose(at, still, size.setScalar(struck && grown < 0.5 ? 1 : 1e-4)));
      const metal = grown * (this.film.color ? 1 - cleared : 1);
      this.silver.setMatrixAt(i, matrix.compose(crystal.at, crystal.turn, size.setScalar(Math.max(1e-4, crystal.size * 1.15 * metal))));
      this.silver.setColorAt(i, tint.set("#2b2a2b"));
      if (this.clouds) {
        this.clouds.setMatrixAt(i, matrix.compose(crystal.at, still, size.setScalar(Math.max(1e-4, crystal.size * 1.9 * (struck ? ramp(dye, crystal.luck) : 0)))));
        this.clouds.setColorAt(i, tint.set(crystal.layer.dye ?? "#ffffff"));
      }
      fly(crystal.at.x, crystal.at.y, crystal.at.z, crystal.hit, crystal.layer.light!);
    });
    this.strays.forEach(stray => fly(stray.x, stray.end, stray.z, stray.hit, stray.tint));
    this.photons.count = flying;
    for (const mesh of [this.halide, this.specks, this.silver, this.clouds, this.photons]) {
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse(child => {
      if (!(child instanceof THREE.Mesh || child instanceof THREE.LineSegments)) return;
      child.geometry.dispose();
      const material = child.material as THREE.MeshBasicMaterial;
      material.map?.dispose();
      material.dispose();
    });
  }
}
