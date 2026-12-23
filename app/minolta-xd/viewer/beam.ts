// Light made visible: rays from the scene, bent by the lens to an upside down picture.
// Everything is in the camera's own frame.
import * as THREE from "three";
import { AXIS } from "./data.ts";
import type { Picture } from "./film.ts";

const LENS_Y = 3.2;
const [SCENE_Z, FRONT_Z, IRIS_Z, SHUTTER_Z, FILM_Z] = [25, 6.6, 4.86, -0.84, -1.335];
const [SCENE_W, SCENE_H] = [18, 12];
const POINTS: [number, number][] = [[0.5, 0.5], [0.14, 0.2], [0.86, 0.2], [0.14, 0.82], [0.86, 0.82], [0.5, 0.12], [0.5, 0.88]];
const PUPIL = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [0.92 * Math.cos((i * Math.PI) / 3 + 0.5), 0.92 * Math.sin((i * Math.PI) / 3 + 0.5)])];
const MIRROR = { at: new THREE.Vector3(AXIS, 3.26, 0.54), normal: new THREE.Vector3(0, 1, 1).normalize() };
const MAX = POINTS.length * PUPIL.length * 7;

export type BeamState = {
  /** f-number of the blades. */
  iris: number;
  mirror: number;
  /** Open part of the frame: light passes between these heights. */
  gate: { top: number; bottom: number };
  /** Overall brightness. */
  power: number;
  /** Seconds, for the pulses that show which way light travels. */
  time: number;
};

export class Beam {
  group = new THREE.Group();
  private rays: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private picture: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private image: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private texture: THREE.Texture;
  private tints: THREE.Color[];

  constructor(source: Picture) {
    this.texture = new THREE.Texture(source.image);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.needsUpdate = true;
    this.tints = POINTS.map(([u, v]) => {
      const i = (Math.floor(v * source.height) * source.width + Math.floor(u * source.width)) * 4;
      const tint = new THREE.Color().setRGB(source.pixels[i] / 255, source.pixels[i + 1] / 255, source.pixels[i + 2] / 255, THREE.SRGBColorSpace);
      // Lift dark spots so every ray can be seen, keeping its colour.
      return tint.multiplyScalar(0.75 / Math.max(0.08, tint.r, tint.g, tint.b));
    });

    const geometry = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    geometry.setAttribute("aRun", new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2));
    this.rays = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { time: { value: 0 }, power: { value: 0 } },
      vertexShader: "attribute vec2 aRun; varying float vRun; varying vec3 vTint; void main() { vRun = aRun.x + (position.y + .5) * aRun.y; vTint = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }",
      fragmentShader: "uniform float time, power; varying float vRun; varying vec3 vTint; void main() { float p = fract(vRun * .16 - time * .55); gl_FragColor = vec4(vTint * (.32 + 1.3 * smoothstep(.55, .95, p) * smoothstep(1., .97, p)) * power, 1.); }",
    }), MAX);
    this.rays.setColorAt(0, new THREE.Color());
    this.rays.frustumCulled = false;

    // The scene, seen by the lens. It faces the camera, so from in front it is back to front.
    this.picture = new THREE.Mesh(new THREE.PlaneGeometry(SCENE_W, SCENE_H), new THREE.MeshBasicMaterial({ map: this.texture, side: THREE.DoubleSide, transparent: true, opacity: 0, toneMapped: false }));
    this.picture.position.set(AXIS, LENS_Y, SCENE_Z);
    this.picture.rotation.y = Math.PI;

    // The picture the lens throws on the film. Only the uncovered strip is lit.
    this.image = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthWrite: false,
      uniforms: { map: { value: this.texture }, power: { value: 0 }, top: { value: 9 }, bottom: { value: 0 }, seen: { value: 9 } },
      vertexShader: "varying vec2 vUv; varying float vY; void main() { vUv = vec2(uv.x, 1. - uv.y); vec4 w = vec4(position, 1.); vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * w; }",
      // `seen` is how far down the first curtain has got: film above it has had light.
      fragmentShader: "uniform sampler2D map; uniform float power, top, bottom, seen; varying vec2 vUv; varying float vY; void main() { vec3 c = pow(texture2D(map, vUv).rgb, vec3(.4545)); float lit = step(top, vY) * step(vY, bottom); float had = step(seen, vY); gl_FragColor = vec4(c * (lit * 1.25 + (1. - lit) * .3), max(lit, had * .55) * power); }",
    }));
    this.image.position.set(AXIS, LENS_Y, FILM_Z);
    this.group.add(this.rays, this.picture, this.image);
  }

  /** `scene` fades the picture in front of the camera. */
  update({ iris, mirror, gate, power, time }: BeamState, scene: number) {
    this.picture.material.opacity = scene;
    this.picture.visible = scene > 0.01;
    const u = this.image.material.uniforms;
    u.power.value = power;
    u.top.value = gate.top - LENS_Y;
    u.bottom.value = gate.bottom - LENS_Y;
    u.seen.value = gate.top - LENS_Y;
    this.rays.visible = power > 0.01;
    if (!this.rays.visible) return;
    this.rays.material.uniforms.time.value = time;
    this.rays.material.uniforms.power.value = power;

    const run = this.rays.geometry.getAttribute("aRun") as THREE.InstancedBufferAttribute;
    const [matrix, turn, middle, size, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
    let n = 0;
    const open = 1.04 * Math.min(1, 1.4 / iris);
    POINTS.forEach(([px, py], i) => {
      const [sx, sy] = [(0.5 - px) * SCENE_W, (0.5 - py) * SCENE_H];
      const target = new THREE.Vector3(AXIS - sx * 0.2, LENS_Y - sy * 0.2, FILM_Z);
      for (const [a, b] of PUPIL) {
        const stops = [
          new THREE.Vector3(AXIS + sx, LENS_Y + sy, SCENE_Z),
          new THREE.Vector3(AXIS + a * open * 1.65 + sx * 0.045, LENS_Y + b * open * 1.65 + sy * 0.045, FRONT_Z),
          new THREE.Vector3(AXIS + a * open, LENS_Y + b * open, IRIS_Z),
        ];
        const from = stops[2];
        const way = target.clone().sub(from).normalize();
        if (mirror < 0.04) {
          // Up off the mirror to the screen, round the prism and out to the eye.
          const hit = from.clone().addScaledVector(way, MIRROR.at.clone().sub(from).dot(MIRROR.normal) / way.dot(MIRROR.normal));
          const off = way.clone().reflect(MIRROR.normal);
          const screen = hit.clone().addScaledVector(off, (5.18 - hit.y) / off.y);
          const side = screen.x - AXIS;
          stops.push(hit, screen, new THREE.Vector3(AXIS - side * 0.75, 7.25, 0.5 + (screen.z - 0.6) * 0.25), new THREE.Vector3(AXIS - side * 0.6, 6.15, 1.75), new THREE.Vector3(AXIS - side * 0.25, 6.2, -2.4));
        } else if (mirror > 0.75) {
          const clear = target.y > gate.top && target.y < gate.bottom;
          stops.push(clear ? target : from.clone().addScaledVector(way, (SHUTTER_Z - from.z) / way.z));
        } else {
          stops.push(from.clone().addScaledVector(way, (1.6 - from.z) / way.z));
        }
        let start = 0;
        for (let k = 1; k < stops.length; k++) {
          const step = stops[k].clone().sub(stops[k - 1]);
          const length = step.length();
          turn.setFromUnitVectors(up, step.divideScalar(length));
          middle.copy(stops[k]).add(stops[k - 1]).multiplyScalar(0.5);
          this.rays.setMatrixAt(n, matrix.compose(middle, turn, size.set(0.014, length, 0.014)));
          this.rays.setColorAt(n, this.tints[i]);
          run.setXY(n, start, length);
          start += length;
          n++;
        }
      }
    });
    this.rays.count = n;
    this.rays.instanceMatrix.needsUpdate = this.rays.instanceColor!.needsUpdate = run.needsUpdate = true;
  }

  dispose() {
    this.group.removeFromParent();
    this.texture.dispose();
    for (const mesh of [this.rays, this.picture, this.image]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
