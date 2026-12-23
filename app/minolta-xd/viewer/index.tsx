"use client";

import dynamic from "next/dynamic";

// The scene needs WebGL and a canvas, so it only ever loads in the browser.
const MinoltaViewer = dynamic(async () => {
  const viewer = await import("./App.tsx");
  await viewer.loadModels();
  return viewer;
}, {
  ssr: false,
  loading: () => <p style={{ display: "grid", placeItems: "center", height: "100%", margin: 0 }}>Setting up the workbench…</p>,
});

export default MinoltaViewer;
