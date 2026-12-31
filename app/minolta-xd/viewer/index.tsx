"use client";

import dynamic from "next/dynamic";
import { preload } from "react-dom";

// Compressed with gzip, because the host does not compress 3D models. It is not named .gz, since some
// hosts unpack those on the way. `pathname` is the same on the server.
const MODELS = new URL("./xd.glb.bin", import.meta.url).pathname;

async function fetchModels() {
  const { ok, status, body } = await fetch(MODELS);
  if (!ok || !body) throw new Error(`The 3D model did not load (${status})`);
  return new Response(body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

// The scene needs WebGL and a canvas, so it only ever loads in the browser.
const Viewer = dynamic(async () => {
  const [viewer, models] = await Promise.all([import("./App.tsx"), fetchModels()]);
  await viewer.loadModels(models);
  // The mat's labels are drawn once, so any font the page is still downloading has to arrive first.
  await document.fonts.ready;
  return viewer;
}, {
  ssr: false,
  loading: () => <p style={{ display: "grid", placeItems: "center", height: "100%", margin: 0 }}>Setting up the workbench…</p>,
});

export default function MinoltaViewer() {
  // The largest file by far, so its download starts with the page and not after the code.
  preload(MODELS, { as: "fetch", crossOrigin: "anonymous" });
  return <Viewer />;
}
