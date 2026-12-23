import { useState, type CSSProperties } from "react";
import { COOL_KELVIN, MAX_KELVIN, MIN_KELVIN, WARM_KELVIN } from "../lib/color";
import quoteStyles from "./ProfileQuote.module.css";

// Range inputs paint their track from --track, a gradient that shows what the
// slider changes (see the shared slider styles in globals.css).
const hueTrack = { "--track": "linear-gradient(90deg, hsl(0 75% 56%), hsl(60 80% 52%), hsl(120 55% 45%), hsl(180 60% 45%), hsl(240 65% 62%), hsl(300 60% 56%), hsl(360 75% 56%))" } as CSSProperties;
const chromaTrack = (hue: number) => ({ "--track": `linear-gradient(90deg, hsl(${hue} 0% 60%), hsl(${hue} 95% 52%))` } as CSSProperties);
const exposureTrack = { "--track": "linear-gradient(90deg, hsl(40 8% 24%), hsl(42 28% 94%))" } as CSSProperties;
const kelvinTrack = { "--track": "linear-gradient(90deg, #f59a4a, #ffc98f 30%, #fbecdc 60%, #e6edf7 82%, #c9daf2)" } as CSSProperties;

export default function ColorLab({
  hue,
  chroma,
  light,
  kelvin,
  setHue,
  setChroma,
  setLight,
  setGamut,
  setKelvin,
}: {
  hue: number;
  chroma: number;
  light: number;
  kelvin: number;
  setHue: (value: number) => void;
  setChroma: (value: number) => void;
  setLight: (value: number) => void;
  setGamut: (value: "P3" | "sRGB") => void;
  setKelvin: (value: number) => void;
}) {
  const [mode, setMode] = useState<"Simple" | "P3" | "sRGB">("Simple");
  const exposure = `${light > 58 ? "+" : ""}${((light - 58) / 10).toFixed(1)} EV`;
  const palettes = [
    { name: "Terracotta", hue: 12, chroma: 88 },
    { name: "Amber", hue: 36, chroma: 78 },
    { name: "Forest", hue: 150, chroma: 48 },
    { name: "Ocean", hue: 202, chroma: 72 },
    { name: "Violet", hue: 265, chroma: 58 },
    { name: "Rose", hue: 338, chroma: 64 },
  ];
  return (
    <>
      <button className={quoteStyles.palette} type="button" popoverTarget="color-lab-body" aria-label="Adjust page colours" title="Adjust page colours">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="12" cy="8" r="6" /><circle cx="8" cy="15" r="6" /><circle cx="16" cy="15" r="6" />
        </svg>
      </button>
      <div popover="auto" className={`color-lab lab-open ${quoteStyles.panel}`} id="color-lab-body" role="group" aria-label="Page colours">
      <button className="lab-head" type="button" popoverTarget="color-lab-body" popoverTargetAction="hide" aria-label="Close page colours">
        <span className="eyebrow">Grade this page</span>
        <span className="live-swatch" aria-hidden="true" />
      </button>
      <div className="lab-body">
      <div className="gamut-switch color-mode-switch" aria-label="Site color character">
        {(["Simple", "P3", "sRGB"] as const).map((item) => (
          <button
            key={item}
            type="button"
            className={mode === item ? "active" : ""}
            onClick={() => { setMode(item); setGamut(item === "Simple" ? "P3" : item); }}
            aria-pressed={mode === item}
          >
            {item === "Simple" ? "Simple" : item === "P3" ? "Vivid / P3" : "Quiet / sRGB"}
          </button>
        ))}
      </div>

      {mode === "Simple" ? <div className="simple-color-controls">
        <p>Pick an accent</p>
        <div className="palette-options" role="group" aria-label="Accent palette">{palettes.map(palette => <button key={palette.name} type="button" aria-pressed={hue === palette.hue && chroma === palette.chroma} onClick={() => { setHue(palette.hue); setChroma(palette.chroma); }}><span style={{ background: `hsl(${palette.hue} ${palette.chroma}% 58%)` }} aria-hidden="true" /><span>{palette.name}</span></button>)}</div>
        <label className="simple-brightness"><span>Page brightness</span><input aria-label="Page brightness" type="range" min="42" max="72" value={light} style={exposureTrack} onChange={event => setLight(Number(event.target.value))} /></label>
        <div className="lab-tone">
          <span id="page-tone-label">Page tone</span>
          <div className="tone-switch" role="group" aria-labelledby="page-tone-label">
            {([["Warm", WARM_KELVIN], ["Cool", COOL_KELVIN]] as const).map(([label, value]) => (
              <button key={label} type="button" aria-pressed={kelvin === value} onClick={() => setKelvin(value)} title={`${label} paper · ${value}K`}>{label}</button>
            ))}
          </div>
        </div>
        <button className="reset-palette" type="button" onClick={() => { setHue(12); setChroma(88); setLight(58); setKelvin(WARM_KELVIN); }}>Reset to original <span aria-hidden="true">↺</span></button>
      </div> : <div className="lab-controls">
        <label>
          <span><b>Accent hue</b><em>{hue}°</em></span>
          <input aria-label="Accent hue" type="range" min="0" max="360" value={hue} style={hueTrack} onChange={(event) => setHue(Number(event.target.value))} />
        </label>
        <label>
          <span><b>Accent chroma</b><em>{chroma}%</em></span>
          <input aria-label="Accent chroma" type="range" min="0" max="100" value={chroma} style={chromaTrack(hue)} onChange={(event) => setChroma(Number(event.target.value))} />
        </label>
        <label>
          <span><b>Exposure</b><em>{exposure}</em></span>
          <input aria-label="Site exposure" type="range" min="42" max="72" value={light} style={exposureTrack} onChange={(event) => setLight(Number(event.target.value))} />
        </label>
        <label>
          <span><b>White balance</b><em>{kelvin}K</em></span>
          <input aria-label="Paper white balance in Kelvin" type="range" min={MIN_KELVIN} max={MAX_KELVIN} step="100" value={kelvin} style={kelvinTrack} onChange={(event) => setKelvin(Number(event.target.value))} />
        </label>
      </div>}

      <p className="lab-readout">{mode === "Simple" ? "Your palette, across the page. Photos stay original." : <>H {hue}° · C {chroma} · {exposure} · {kelvin}K</>}</p>
      </div>
    </div>
    </>
  );
}
