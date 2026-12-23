"use client";

// Controls drawn after the camera's own: the lettered mode plate, dials that show the next
// value on either side, and a film cassette with the same label as the 3D one.
import type { ReactNode } from "react";
import type { Mode } from "./exposure.ts";
import type { Film } from "./film.ts";
import styles from "./Controls.module.css";

const MODES: [Mode, string][] = [["M", "Manual"], ["A", "Aperture first"], ["S", "Speed first"]];

/** M, A and S as on the camera, with the switch's white dot beside the chosen one. */
export function ModePlate({ mode, disabled, onMode }: { mode: Mode; disabled: boolean; onMode: (mode: Mode) => void }) {
  return (
    <div className={styles.control} role="group" aria-label="Mode">
      <div className={styles.plate} data-window>
        {MODES.map(([id, name]) => (
          <button key={id} type="button" data-mode={id} disabled={disabled} aria-pressed={mode === id} aria-label={name} title={name} onClick={() => onMode(id)}>{id}</button>
        ))}
      </div>
      <span>{MODES.find(([id]) => id === mode)![1]}</span>
    </div>
  );
}

/** A window onto a dial: press the value on either side to turn to it. */
export function Dial({ label, values, at, disabled, idle, onStep }: { label: string; values: string[]; at: number; disabled: boolean; /** The camera sets this one itself. */ idle?: boolean; onStep: (by: number) => void }) {
  const side = (by: number) => {
    const value = values[at + by];
    return <button type="button" disabled={disabled || value === undefined} aria-label={value === undefined ? `${label}: end of the dial` : `${label}: turn to ${value}`} onClick={() => onStep(by)}>{value}</button>;
  };
  return (
    <div className={styles.control} role="group" aria-label={label} data-idle={idle}>
      <div className={styles.dial} data-window>{side(-1)}<output>{values[at]}</output>{side(1)}</div>
      <span>{label}</span>
    </div>
  );
}

export function Cassette({ film }: { film: Film }) {
  const [body, band, ink] = film.roll;
  const [name, speed] = [film.label.replace(/ \d+$/, ""), film.iso];
  return (
    <svg className={styles.cassette} viewBox="0 0 96 64" aria-hidden="true">
      {/* The leader, cut to half width, with its row of holes. */}
      <path d="M44 9H72Q78 9 79 15T86 29H94V55H44Z" fill={film.emulsion} />
      {[49, 56, 63, 70, 77, 84].map(x => <rect key={x} x={x} y="49" width="3.4" height="4" rx=".8" fill="#26231e" />)}
      {[49, 56, 63, 70].map(x => <rect key={x} x={x} y="11" width="3.4" height="4" rx=".8" fill="#26231e" />)}
      <rect x="17" y="0" width="13" height="6" rx="1.5" fill="#1c1b19" />
      <rect x="17" y="58" width="13" height="6" rx="1.5" fill="#1c1b19" />
      <rect x="4" y="6" width="40" height="52" fill={body} />
      <rect x="4" y="8" width="40" height="10" fill={band} />
      <rect x="4" y="50" width="40" height="3" fill={band} />
      <text x="24" y="31" fill={ink} textLength={name.length > 5 ? 34 : undefined} lengthAdjust="spacingAndGlyphs">{name}</text>
      <text x="24" y="45" fill={ink} className={styles.speed}>{speed}</text>
      <rect x="4" y="6" width="40" height="52" fill="url(#cassette-round)" />
      <rect x="2.5" y="4.5" width="43" height="4" rx="1.4" fill="#b9b6ae" />
      <rect x="2.5" y="55.5" width="43" height="4" rx="1.4" fill="#96938b" />
      <defs>
        <linearGradient id="cassette-round"><stop stopColor="#000" stopOpacity=".42" /><stop offset=".28" stopColor="#fff" stopOpacity=".26" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".5" /></linearGradient>
      </defs>
    </svg>
  );
}

const PATHS = {
  finder: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>,
  camera: <><path d="M3 8.5h4.5L9 5.5h6l1.5 3H21v10H3Z" /><circle cx="12" cy="13" r="3.4" /></>,
  wind: <><circle cx="8.5" cy="15.5" r="4.5" /><path d="M13 14h7.5a1.5 1.5 0 0 1 0 3H13" /><path d="M19.5 10A11 11 0 0 0 9.5 4.5M12.3 1.8 9.3 4.5l2.9 2.8" /></>,
  blades: <><circle cx="12" cy="12" r="9" /><path d="m9.4 7.5 8.9-1.9M14.6 7.5l6.1 6.7M17.2 12l-2.8 8.6M14.6 16.5l-8.9 1.9M9.4 16.5 3.3 9.8M6.8 12l2.8-8.6" /></>,
};

export const Icon = ({ name }: { name: keyof typeof PATHS }): ReactNode => <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;
