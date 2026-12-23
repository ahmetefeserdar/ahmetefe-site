"use client";

import { useState } from "react";
import { Engine } from "./engine.ts";
import { planReassembly } from "./plan.ts";
import { Shoot } from "./shoot.ts";
import Shooting from "./Shooting.tsx";
import styles from "./Viewer.module.css";
import Viewer from "./Viewer.tsx";

export { loadModels } from "./models.ts";

type Section = "apart" | "shoot";

/** One camera, two things to do with it. Both sections share it, so it keeps its state. */
export default function App() {
  const [engine] = useState(() => new Engine());
  const [shoot] = useState(() => new Shoot(engine));
  const [section, setSection] = useState<Section>("apart");

  const open = (next: Section) => {
    // A camera in pieces cannot take a photo, so it goes back together first.
    if (next === "shoot") {
      if (engine.getSnapshot().playing) engine.skip();
      const { out } = engine.getSnapshot();
      if (out.size) engine.play(planReassembly(out), true);
    }
    setSection(next);
  };

  const sections = (
    <div className={styles.sections} role="group" aria-label="Section">
      <button type="button" aria-pressed={section === "apart"} onClick={() => open("apart")}>Take apart</button>
      <button type="button" aria-pressed={section === "shoot"} onClick={() => open("shoot")}>Shoot</button>
    </div>
  );
  return section === "apart" ? <Viewer key="apart" engine={engine} sections={sections} /> : <Shooting key="shoot" engine={engine} shoot={shoot} sections={sections} />;
}
