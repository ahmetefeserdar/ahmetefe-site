"use client";

import { useRef } from "react";
import { APERTURE_SCALE, SPEED_SCALE, blurOnFilm, expose, litMarks } from "./exposure.ts";
import { SCENE } from "./film.ts";
import type { ShootState } from "./shoot.ts";
import styles from "./Shooting.module.css";

// Laid out from photos of the real finder, on a 1000 x 748 field.
const FRAME = "M39 50H909Q917 50 917 58V160L899 178V497L917 515V623Q917 631 909 631H39Q31 631 31 623V58Q31 50 39 50Z";
const ROW = (i: number) => 223 + i * 25.7;
const LED = "#ff3a28";

/** What the eye sees: the scene, the focusing aids and the meter's lights. */
export default function Finder({ state, onFocus }: { state: ShootState; onFocus: (by: number) => void }) {
  const grip = useRef<number | null>(null);
  const scene = SCENE[state.scene];
  const { meter } = expose(state, scene.ev);
  const lit = state.dark ? [] : litMarks(meter);
  // The finder shows the lens wide open, until the blades are closed by hand.
  const aperture = state.preview ? state.aperture : 1.4;
  const blur = (blurOnFilm(scene.distance, state.focus, aperture) / 3.6) * 50;
  const apart = Math.min(9, (blurOnFilm(scene.distance, state.focus, 1.4) / 3.6) * 100 * 1.6) * (state.focus > scene.distance ? 1 : -1);
  const labels = state.mode === "S" ? APERTURE_SCALE : SPEED_SCALE;
  const picture = { backgroundImage: `url(${scene.src})` };
  const dim = state.preview ? Math.max(0.12, (1.4 / state.aperture) ** 1.1) : 1;

  return (
    // Dragging across the picture turns the focus ring.
    <div
      className={styles.finder} role="img" aria-label={`Viewfinder: ${scene.name}, mode ${state.mode}`}
      onPointerDown={event => { grip.current = event.clientX; event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={event => {
        if (grip.current === null) return;
        const clicks = Math.trunc((event.clientX - grip.current) / 24);
        if (!clicks) return;
        grip.current += clicks * 24;
        onFocus(clicks);
      }}
      onPointerUp={() => { grip.current = null; }}
      onPointerCancel={() => { grip.current = null; }}
    >
      <div className={styles.eye}>
        <div className={styles.scene} style={{ opacity: state.dark ? 0 : dim }}>
          <div className={styles.ground} style={{ ...picture, filter: `blur(${blur.toFixed(2)}cqw)` }} />
          {/* Tiny prisms break the picture up by the same error, and vanish in focus. */}
          <div className={styles.prisms}>
            {([[1, 1], [-1, -1], [1, -1], [-1, 1]] as const).map(([x, y], facet) => (
              <div key={facet} data-facet={facet}><i style={{ ...picture, translate: `${(apart * x * 0.45).toFixed(2)}cqw ${(apart * y * 0.45).toFixed(2)}cqw` }} /></div>
            ))}
          </div>
          {/* The two halves slide apart when the lens is out of focus. */}
          <div className={styles.split} data-half="top"><i style={{ ...picture, translate: `${apart.toFixed(2)}cqw 0` }} /></div>
          <div className={styles.split} data-half="bottom"><i style={{ ...picture, translate: `${(-apart).toFixed(2)}cqw 0` }} /></div>
        </div>
        <svg viewBox="0 0 1000 748" aria-hidden="true">
          <path d={`M-20 -20H1020V768H-20Z ${FRAME}`} fill="#070707" fillRule="evenodd" />
          <g opacity={state.dark ? 0 : 1}>
            <circle cx="474" cy="340" r="64" className={styles.rings} />
            <circle cx="474" cy="340" r="32" className={styles.rings} />
            <path d="M442 340H506" className={styles.rings} />
          </g>
          <path d={`M927 ${ROW(-1) - 8}l8 14h-16z`} fill={meter.light === "over" && !state.dark ? LED : "#2c2422"} />
          <path d={`M927 ${ROW(10) + 8}l8 -14h-16z`} fill={meter.light === "under" && !state.dark ? LED : "#2c2422"} />
          {SPEED_SCALE.slice(0, 10).map((_, i) => <circle key={i} cx="927" cy={ROW(i)} r="5.5" fill={lit.includes(i) ? LED : "#2c2422"} className={lit.includes(i) ? styles.lit : undefined} />)}
          <g className={styles.figures}>
            {labels.map((label, i) => <text key={label} x="963" y={ROW(i) + 7.5}>{label}</text>)}
          </g>
          <g className={styles.below}>
            <text x="450" y="700">{state.aperture}</text>
            {/* A hides the speed, but the manual says O, B and X show in any mode. */}
            {(state.mode !== "A" || typeof state.speed === "string") && <text x="614" y="700">{state.speed}</text>}
          </g>
        </svg>
      </div>
    </div>
  );
}
