import * as THREE from "three";
import { GROUPS, PARTS, fastenerRow, type Group, type ToolId } from "./data.ts";
import { canvasTexture } from "./materials.ts";

export const MAT = { width: 66, depth: 41.5, z: -4.5 };
export const TOOL_REST: Record<ToolId, { x: number; z: number }> = {
  driver: { x: -20, z: 38.4 },
  wrench: { x: -4, z: 38.4 },
  iron: { x: 13, z: 38.4 },
};
const TOOL_NAMES: Record<ToolId, string> = { driver: "Screwdriver", wrench: "Ring wrench", iron: "Soldering iron" };
const ZONES: Record<Group, [number, number, number, number]> = {
  Outside: [-32, 1, -16.6, 35.5],
  Top: [-15.8, 1, -0.4, 35.5],
  Front: [0.4, 1, 15.8, 16.6],
  Bottom: [0.4, 17.4, 15.8, 35.5],
  Inside: [16.6, 1, 32, 35.5],
};

/** A fine moulded grain, so the mat catches the light like rubber. */
function grainTexture() {
  const size = 256;
  const texture = canvasTexture(size, size, ctx => {
    const image = ctx.createImageData(size, size);
    let seed = 11;
    for (let i = 0; i < image.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      image.data.fill(90 + (seed % 120), i, i + 3);
      image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  });
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(MAT.width / 3, MAT.depth / 3);
  return texture;
}

/** Rounded rectangle from the mat's corner, pulled in by `inset`. */
function outline(inset: number, radius: number) {
  const [x0, y0, x1, y1] = [inset, inset, MAT.width - inset, MAT.depth - inset];
  const shape = new THREE.Shape();
  shape.moveTo(x0 + radius, y0).lineTo(x1 - radius, y0).absarc(x1 - radius, y0 + radius, radius, -Math.PI / 2, 0, false);
  shape.lineTo(x1, y1 - radius).absarc(x1 - radius, y1 - radius, radius, 0, Math.PI / 2, false);
  shape.lineTo(x0 + radius, y1).absarc(x0 + radius, y1 - radius, radius, Math.PI / 2, Math.PI, false);
  shape.lineTo(x0, y0 + radius).absarc(x0 + radius, y0 + radius, radius, Math.PI, Math.PI * 1.5, false);
  return shape;
}

/** The printed work mat: one zone per group, with an outline and name for every part. */
export function buildMat() {
  const scale = 46;
  const px = (x: number) => (x + MAT.width / 2) * scale;
  const pz = (z: number) => z * scale;
  const map = canvasTexture(MAT.width * scale, MAT.depth * scale, ctx => {
    const family = getComputedStyle(document.body).fontFamily;
    const font = (size: number, weight = 500) => (ctx.font = `${weight} ${size * scale}px ${family}`);
    ctx.fillStyle = "#27434c";
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.strokeStyle = "rgba(255,255,255,.045)";
    ctx.lineWidth = 2;
    for (let x = 0; x <= MAT.width; x += 2) ctx.strokeRect(x * scale, 0, 0, ctx.canvas.height);
    for (let z = 0; z <= MAT.depth; z += 2) ctx.strokeRect(0, z * scale, ctx.canvas.width, 0);

    for (const group of GROUPS) {
      const [x0, z0, x1, z1] = ZONES[group];
      ctx.fillStyle = "rgba(255,255,255,.04)";
      ctx.strokeStyle = "rgba(243,239,231,.5)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(px(x0), pz(z0), (x1 - x0) * scale, (z1 - z0) * scale, 0.5 * scale);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f3efe7";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      font(1.05, 600);
      ctx.fillText(group, px(x0 + 0.5), pz(z0 + 1.35));
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const part of PARTS) {
      const { name, mat } = part;
      ctx.strokeStyle = "rgba(243,239,231,.55)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 9]);
      ctx.beginPath();
      if (mat.round) ctx.arc(px(mat.x), pz(mat.z), (mat.w / 2 + 0.1) * scale, 0, 7);
      else ctx.roundRect(px(mat.x - mat.w / 2), pz(mat.z - mat.d / 2), mat.w * scale, mat.d * scale, 0.25 * scale);
      ctx.stroke();
      ctx.fillStyle = "rgba(243,239,231,.86)";
      font(0.56);
      const words = name.split(" ");
      const lines = [""];
      for (const word of words) {
        const next = `${lines.at(-1)} ${word}`.trim();
        if (ctx.measureText(next).width > Math.max(mat.w, 3.6) * scale && lines.at(-1)) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      lines.forEach((line, i) => ctx.fillText(line, px(mat.x), pz(mat.z + mat.d / 2 + fastenerRow(part) + i * 0.66)));
    }
    ctx.setLineDash([]);
    font(0.62);
    ctx.textAlign = "left";
    for (const id of Object.keys(TOOL_REST) as ToolId[]) {
      ctx.fillStyle = "rgba(243,239,231,.86)";
      ctx.fillText(TOOL_NAMES[id], px(TOOL_REST[id].x), pz(39.7));
    }
  });

  const { width: w, depth: d } = MAT;
  const geometry = new THREE.ExtrudeGeometry(outline(0, 1.4), { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelOffset: -0.08, bevelSegments: 3 });
  // Extrusion UVs are in outline units, so scale them to fit the print once.
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w, uv.getY(i) / d);
  const rubber = new THREE.MeshStandardMaterial({ color: "#1f3a43", roughness: 0.62 });
  const top = new THREE.MeshStandardMaterial({ map, roughness: 0.68, bumpMap: grainTexture(), bumpScale: 0.6 });
  const mat = new THREE.Mesh(geometry, [top, rubber]);

  // A raised lip keeps small screws from rolling off.
  const lip = outline(0.02, 1.38);
  lip.holes.push(outline(0.62, 0.78));
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(lip, { depth: 0.12, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelOffset: -0.14, bevelSegments: 5 }), rubber);
  rim.position.z = 0.36;
  rim.castShadow = true;
  mat.add(rim);

  mat.rotation.x = -Math.PI / 2;
  mat.position.set(-w / 2, -0.38, MAT.z + d);
  mat.receiveShadow = rim.receiveShadow = true;
  return mat;
}
