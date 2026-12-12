"use client";

import { useState } from "react";
import styles from "./LensesProject.module.css";

// Measurements from the lenses.fyi catalog, Sony E versions only.
const lenses = [
  { name: "Sony 28–60mm", length: 45, diameter: 66.6, weight: 167, icon: "sony" },
  { name: "Sony 20–70mm G", length: 99, diameter: 78.7, weight: 488, icon: "sony-2070g" },
  { name: "Viltrox 40mm", length: 59.5, diameter: 65, weight: 167, icon: "viltrox" },
];

export default function LensesProject() {
  const [pair, setPair] = useState([0, 1]);
  const [left, right] = pair.map(index => lenses[index]);
  const longer = left.length > right.length ? left : right;
  const lengthDiff = Math.abs(left.length - right.length);
  const weightDiff = Math.abs(left.weight - right.weight);

  function choose(side: number, index: number) {
    setPair(current => current.map((value, i) =>
      i === side ? index : value === index ? current[side] : value
    ));
  }

  return (
    <section className={styles.project} id="lenses-fyi" aria-labelledby="lenses-project-title">
      <div className={styles.copy}>
        <p className={styles.eyebrow}>Side project · Photography &amp; software</p>
        <h2 id="lenses-project-title">lenses<span>.fyi</span></h2>
        <p className={styles.description}>
          How much bigger is my everyday zoom than my compact kit lens?
          I built lenses.fyi to check which lenses fit, compare specs and see
          them side by side at the same scale.
        </p>
        <p className={styles.note}>
          A Python pipeline brings together open datasets and manufacturers’
          specifications. You can trace measurements back to their sources.
        </p>
        <a className={styles.visit} href="https://lenses.fyi/" target="_blank" rel="noopener noreferrer">
          Explore lenses.fyi <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
        </a>
      </div>
      <div className={styles.preview} role="group" aria-label="Compare my Sony A7C lenses">
        <div className={styles.previewBar}>My A7C lenses <span>Same scale</span></div>
        <div className={styles.lenses}>
          {[left, right].map((lens, side) => (
            <figure key={side}>
              <div className={styles.drawing}>
                <svg viewBox="0 0 120 110" aria-hidden="true">
                  <g key={lens.icon} transform={`translate(${(120-lens.diameter)/2} ${106-lens.length})`}>
                    <rect x="7" y={lens.length-5} width={lens.diameter-14} height="5" fill="currentColor" />
                    <rect x="4" y={lens.length-11} width={lens.diameter-8} height="8" rx="2" fill="currentColor" />
                    <rect width={lens.diameter} height={lens.length-9} rx="3" fill="currentColor" />
                    <rect x="2" y="2" width={lens.diameter-4} height="2" fill="var(--muted)" />
                    {Array.from({length: 24}, (_, i) => (
                      <path key={i} d={`M${4+i*(lens.diameter-8)/23} 7v${lens.length*.34}`} stroke="var(--paper)" opacity=".34" />
                    ))}
                    <path d={`M0 ${lens.length*.6}h${lens.diameter} M0 ${lens.length-5}h${lens.diameter}`} stroke="var(--paper)" opacity=".6" />
                    {lens.icon === "sony-2070g" && <>
                      <rect x="2" y="47" width={lens.diameter-4} height="10" rx="1" fill="var(--paper)" opacity=".15" />
                      <text x="9" y="54" fontSize="5" fill="var(--paper)">FE 4/20–70 G</text>
                      <circle cx="17" cy="71" r="5" fill="none" stroke="var(--paper)" opacity=".55" />
                      <rect x="57" y="66" width="10" height="10" rx="2" fill="var(--paper)" />
                      <text x="59" y="74" fontSize="8" fontWeight="bold" fill="currentColor">G</text>
                    </>}
                    {lens.icon === "viltrox" && <>
                      <text x="7" y="30" fontSize="5" fill="var(--paper)">VILTROX</text>
                      <text x="7" y="45" fontSize="6" fill="var(--paper)">40 / 2.5</text>
                    </>}
                    <circle cx={lens.diameter/2} cy={lens.length-9} r="1.5" fill="var(--accent)" />
                  </g>
                </svg>
              </div>
              <figcaption>
                <select aria-label={side === 0 ? "Left lens" : "Right lens"} value={pair[side]}
                  onChange={event => choose(side, Number(event.target.value))}>
                  {lenses.map((choice, index) => (
                    <option key={choice.icon} value={index}>{choice.name}</option>
                  ))}
                </select>
                <small>Ø {lens.diameter} × {lens.length} mm · {lens.weight} g</small>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className={styles.result} role="status">
          {longer.name} is {lengthDiff} mm longer{weightDiff ? ` and ${weightDiff} g heavier.` : `. Both weigh ${left.weight} g.`}
        </p>
      </div>
    </section>
  );
}
