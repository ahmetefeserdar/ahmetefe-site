// How every surface looks, and the light it sits in. The model names a finish for each
// surface, and this file turns the name into a real material.
import * as THREE from "three";

export function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// --- Height maps -------------------------------------------------------------------

function heightMap(size: number, height: (x: number, y: number) => number, repeat: number) {
  const texture = canvasTexture(size, size, ctx => {
    const image = ctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      image.data.fill(255 * height((i % size) / size, Math.floor(i / size) / size), i * 4, i * 4 + 3);
      image.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  });
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  return texture;
}

/** Soft pebbles with creases between them: distance to the nearest two of scattered points. */
function pebbles(columns: number, rows: number, seed = 3) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const points = Array.from({ length: columns * rows }, () => [random(), random()]);
  return (u: number, v: number) => {
    // Bend the grid a little, so the creases wander like hide.
    const x = u * columns + 0.35 * Math.sin(v * Math.PI * 8) + 0.2 * Math.sin(v * Math.PI * 22 + u * Math.PI * 6);
    const y = v * rows + 0.3 * Math.sin(u * Math.PI * 10);
    let [near, next] = [9, 9];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = Math.floor(x) + dx;
      const cy = Math.floor(y) + dy;
      const [px, py] = points[((cy + rows) % rows) * columns + ((cx + columns) % columns)];
      const distance = Math.hypot(px + cx - x, py + cy - y);
      if (distance < near) [near, next] = [distance, near];
      else if (distance < next) next = distance;
    }
    // Creases are soft, and some fade away before they meet the next.
    const depth = 0.55 + 0.45 * Math.sin(u * Math.PI * 14 + 3 * Math.sin(v * Math.PI * 6)) * Math.sin(v * Math.PI * 18 + 2 * Math.sin(u * Math.PI * 4));
    const t = Math.min(1, (next - near) / 0.42);
    return 0.95 - 0.5 * depth * (1 - t * t * (3 - 2 * t)) - 0.12 * Math.min(1, near) ** 2;
  };
}

const once = <T>(make: () => T) => {
  let made: T | undefined;
  return () => (made ??= make());
};
// Panel coordinates run 4 cm per unit.
const leather = once(() => heightMap(1024, pebbles(34, 62), 1));
const dimples = once(() => heightMap(128, (x, y) => 1 - Math.max(0, 1 - Math.hypot(x - 0.5, y - 0.5) * 2.6) ** 2, 34));

// --- Finishes ----------------------------------------------------------------------

type Look = Partial<Record<"color", string> & Record<
  "metalness" | "roughness" | "clearcoat" | "clearcoatRoughness" | "opacity" | "anisotropy" | "iridescence" | "envMapIntensity" | "sheen" | "bumpScale" | "specularIntensity", number>> & {
  /** Size and strength of fine surface grain. */
  grain?: [number, number];
  /** Fine lathe marks running round the part. */
  turned?: number;
  /** Glass: shows only what it reflects. */
  glass?: boolean;
  bump?: () => THREE.Texture;
};

const LOOKS: Record<string, Look> = {
  paint: { color: "#202022", metalness: 0, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.4, grain: [90, 0.14] },
  gloss: { color: "#0d0d0e", metalness: 0, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.13, grain: [60, 0.03] },
  plastic: { color: "#141415", metalness: 0, roughness: 0.5, grain: [120, 0.12] },
  black: { color: "#1a1a1c", metalness: 0.1, roughness: 0.42 },
  dark: { color: "#1c1c1d", metalness: 0, roughness: 0.58, grain: [90, 0.1] },
  leather: { color: "#17171a", metalness: 0, roughness: 0.56, bump: leather, bumpScale: 4, clearcoat: 0.12, clearcoatRoughness: 0.42 },
  rubber: { color: "#131314", metalness: 0, roughness: 0.68, grain: [110, 0.12] },
  foam: { color: "#0b0b0c", metalness: 0, roughness: 1, specularIntensity: 0.25, grain: [38, 0.9] },
  cloth: { color: "#131314", metalness: 0, roughness: 1, sheen: 0.4, grain: [70, 0.4] },
  dimpled: { color: "#1b1c1e", metalness: 0.35, roughness: 0.34, bump: dimples, bumpScale: 4, clearcoat: 0.4, clearcoatRoughness: 0.2 },
  chrome: { color: "#e4e4e2", metalness: 1, roughness: 0.13 },
  chromeTurned: { color: "#e2e2e0", metalness: 1, roughness: 0.2, anisotropy: 0.6, turned: 0.05 },
  satin: { color: "#c9c9c7", metalness: 1, roughness: 0.34, grain: [140, 0.06] },
  satinTurned: { color: "#c9c9c7", metalness: 1, roughness: 0.32, anisotropy: 0.75, turned: 0.12 },
  steel: { color: "#9a9b9c", metalness: 1, roughness: 0.34 },
  brass: { color: "#c49a50", metalness: 1, roughness: 0.32, grain: [120, 0.05] },
  brassTurned: { color: "#c49a50", metalness: 1, roughness: 0.3, anisotropy: 0.6, turned: 0.1 },
  copper: { color: "#c67a48", metalness: 1, roughness: 0.34 },
  contact: { color: "#d2c190", metalness: 1, roughness: 0.3 },
  casting: { color: "#8f9192", metalness: 1, roughness: 0.55, grain: [45, 0.3] },
  blade: { color: "#3d3e41", metalness: 0.9, roughness: 0.42, grain: [150, 0.05] },
  silvered: { color: "#6b625b", metalness: 0.95, roughness: 0.16 },
  mirror: { color: "#eef1f2", metalness: 1, roughness: 0.02 },
  glass: { color: "#05070c", metalness: 0, roughness: 0.03, iridescence: 0.5, envMapIntensity: 1.2 },
  coating: { color: "#8f86c8", roughness: 0.02, glass: true, envMapIntensity: 0.55 },
  amber: { color: "#e2a25a", roughness: 0.02, glass: true, envMapIntensity: 0.55 },
  greenCoat: { color: "#7fc0a0", roughness: 0.02, glass: true, envMapIntensity: 0.45 },
  rearCoat: { color: "#d8b070", roughness: 0.02, glass: true, envMapIntensity: 0.45 },
  clear: { color: "#dfe9ec", metalness: 0, roughness: 0.04, opacity: 0.32, clearcoat: 1 },
  frosted: { color: "#dde3e4", metalness: 0, roughness: 0.45, opacity: 0.72 },
  frost: { color: "#c3ccd6", metalness: 0, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2 },
  tantalum: { color: "#c4581f", metalness: 0, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 },
  board: { color: "#23563b", metalness: 0, roughness: 0.45, clearcoat: 0.7, clearcoatRoughness: 0.25 },
  flex: { color: "#a85d1a", metalness: 0, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 },
};

const NOISE = /* glsl */ `
  varying vec3 vSpot;
  float hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
`;

/** Adds grain and lathe marks to a standard material. */
function detail(material: THREE.MeshPhysicalMaterial, { grain, turned }: Look) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSpot;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position;");
    let { fragmentShader } = shader;
    fragmentShader = fragmentShader.replace("#include <common>", `#include <common>\n${NOISE}`);
    if (turned) {
      fragmentShader = fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        float groove = hash3(vec3(floor(vUv.y * 260.), 3., 7.)) - .5;
        roughnessFactor += ${turned.toFixed(3)} * groove * (1. - smoothstep(.3, 1.2, fwidth(vUv.y * 260.)));`);
    }
    if (grain) {
      const [scale, strength] = grain;
      // Fades out before the grain gets finer than a pixel, so it never sparkles.
      fragmentShader = fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        vec3 fine = vSpot * ${scale.toFixed(1)};
        float reach = length(fwidth(fine));
        // It also fades very close up, where the grain would turn into visible blocks.
        float seen = (1. - smoothstep(.4, 1.6, reach)) * smoothstep(.015, .12, reach);
        if (seen > 0.) normal = normalize(normal + ${strength.toFixed(3)} * seen * (vec3(noise3(fine), noise3(fine + 17.), noise3(fine + 31.)) - .5));`);
    }
    shader.fragmentShader = fragmentShader;
  };
  material.customProgramCacheKey = () => JSON.stringify([grain, turned]);
}

/** The material for a named finish. Unlisted names keep the colour the model gives them. */
export function finish(name: string, from?: THREE.MeshStandardMaterial) {
  const look = LOOKS[name];
  if (!look && from) return from.clone();
  const { grain, turned, glass, bump, ...values } = look ?? {};
  const material = new THREE.MeshPhysicalMaterial(values);
  material.name = name;
  if (bump) material.bumpMap = bump();
  if (values.opacity) Object.assign(material, { transparent: true, depthWrite: false });
  if (values.anisotropy) material.anisotropyRotation = Math.PI / 2;
  if (glass) {
    // Coated glass adds a tinted reflection and otherwise lets everything behind it through.
    material.setValues({ specularColor: new THREE.Color(values.color), color: "#000000", metalness: 0, specularIntensity: 1, ior: 1.9 });
    Object.assign(material, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  }
  if (grain || turned) detail(material, { grain, turned });
  if (from) material.side = from.side;
  return material;
}

// --- Light -------------------------------------------------------------------------

/** A small photo studio: large soft lights in a dim room, for long clean reflections. */
export function studioLight(gl: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying vec3 vAt; void main() { vAt = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec3 vAt; void main() { vec3 floorTone = vec3(.36, .31, .25), wall = vec3(.17, .165, .16), top = vec3(.10); gl_FragColor = vec4(vAt.y < 0. ? mix(wall, floorTone, smoothstep(0., .45, -vAt.y)) : mix(wall, top, smoothstep(0., .8, vAt.y)), 1.); }",
  }));
  room.add(shell);
  // Edges fall off, as they do on a real softbox.
  const softbox = (width: number, height: number, power: number, at: [number, number, number], tint = "#ffffff") => {
    const light = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, uniforms: { tint: { value: new THREE.Color(tint).multiplyScalar(power) } },
      vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "uniform vec3 tint; varying vec2 vAt; void main() { vec2 e = smoothstep(vec2(1.), vec2(.72), abs(vAt)); gl_FragColor = vec4(tint * (.75 + .25 * (1. - dot(vAt, vAt) * .5)), e.x * e.y); }",
    }));
    light.position.set(...at);
    light.lookAt(0, 0, 0);
    room.add(light);
  };
  softbox(26, 15, 5.5, [-6, 24, 9]);
  softbox(7, 26, 6.5, [-25, 6, 8], "#fff6ea");
  softbox(5, 24, 5, [26, 8, 2], "#eaf2ff");
  softbox(30, 12, 4.2, [4, 13, -25]);
  softbox(9, 6, 2.2, [9, 7, 27]);
  const generator = new THREE.PMREMGenerator(gl);
  const target = generator.fromScene(room, 0.012);
  generator.dispose();
  room.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry.dispose();
    (child.material as THREE.Material).dispose();
  });
  return target;
}
