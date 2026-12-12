"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { CSSProperties, useCallback, useMemo, useState, useSyncExternalStore } from "react";

import { digitalPhotos, photos, orderedPhotos, profileFrames, type Photo } from "../photos";
import frameLoader from "../frame-loader";
import SensorField from "./SensorField";
import Navigation from "./Navigation";
import MergeEnergy from "./MergeEnergy";
import galleryStyles from "./Gallery.module.css";
import contact from "./Contact.module.css";
import GearDisplay from "./GearDisplay";
import LensesProject from "./LensesProject";
import Journey from "./Journey";
import quoteStyles from "./ProfileQuote.module.css";

const Lightbox = dynamic(() => import("./Lightbox"), { ssr: false });

function chooseProfilePhoto() {
  const candidates = photos.filter(photo =>
    profileFrames.some(frame => photo.src === `/frames/${frame}.webp`)
  );
  const key = "portfolio-last-profile-photo";
  let previous: string | null = null;
  try {
    previous = localStorage.getItem(key);
  } catch {
    // Random selection still works with storage disabled.
  }
  const pool = candidates.filter(photo => photo.src !== previous);
  const choice = pool[Math.floor(Math.random() * pool.length)] ?? candidates[0] ?? photos[0];
  try {
    localStorage.setItem(key, choice.src);
  } catch {
    // Remembering the previous frame is optional.
  }
  return choice;
}

// One choice per document, shared across re-renders and Strict Mode mounts.
const visitPhoto = typeof window === "undefined" ? null : chooseProfilePhoto();
const subscribeToVisit = () => () => {};
const readVisitPhoto = () => visitPhoto;
const serverPhoto = () => null;

// WCAG relative luminance of an hsl() colour, so the palette can be checked
// against the paper before it reaches the page.
function hslLuminance(hue: number, saturation: number, lightness: number) {
  const chroma = (saturation / 100) * Math.min(lightness / 100, 1 - lightness / 100);
  const channel = (offset: number) => {
    const k = (offset + hue / 30) % 12;
    const value = lightness / 100 - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4);
}

// The lightest — so the most vivid — lightness that still clears `target`
// against the paper. Amber and Forest at full brightness reach barely 1.5:1
// unaided, which is why the accent is graded rather than used raw for text.
function readableLightness(hue: number, saturation: number, paperLuminance: number, target: number) {
  let low = 0;
  let high = 100;
  for (let step = 0; step < 18; step += 1) {
    const mid = (low + high) / 2;
    if ((paperLuminance + 0.05) / (hslLuminance(hue, saturation, mid) + 0.05) >= target) low = mid;
    else high = mid;
  }
  return Math.floor(low);
}

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <span aria-hidden="true">{diagonal ? "↗" : "→"}</span>;
}

// Paper white balance, in Kelvin. The simple mode offers two presets; the
// precision modes expose the whole range.
const WARM_KELVIN = 3200;
const COOL_KELVIN = 5600;
const MIN_KELVIN = 2700;
const MAX_KELVIN = 6500;

// Signed tint strength: 1 at 3200K (the original warm paper), 0 at a neutral
// 5000K, and negative towards daylight, reaching -1 at 6500K.
const kelvinTint = (kelvin: number) => kelvin <= 5000 ? (5000 - kelvin) / 1800 : -(kelvin - 5000) / 1500;

// Range inputs paint their track from --track, a gradient that shows what the
// slider changes (see the shared slider styles in globals.css).
const hueTrack = { "--track": "linear-gradient(90deg, hsl(0 75% 56%), hsl(60 80% 52%), hsl(120 55% 45%), hsl(180 60% 45%), hsl(240 65% 62%), hsl(300 60% 56%), hsl(360 75% 56%))" } as CSSProperties;
const chromaTrack = (hue: number) => ({ "--track": `linear-gradient(90deg, hsl(${hue} 0% 60%), hsl(${hue} 95% 52%))` } as CSSProperties);
const exposureTrack = { "--track": "linear-gradient(90deg, hsl(40 8% 24%), hsl(42 28% 94%))" } as CSSProperties;
const kelvinTrack = { "--track": "linear-gradient(90deg, #f59a4a, #ffc98f 30%, #fbecdc 60%, #e6edf7 82%, #c9daf2)" } as CSSProperties;

function ColorLab({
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

function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const readDarkTheme = () => document.documentElement.dataset.theme === "dark";
const serverDarkTheme = () => false;

export default function Portfolio() {
  const profilePhoto = useSyncExternalStore(subscribeToVisit, readVisitPhoto, serverPhoto);
  const isDark = useSyncExternalStore(subscribeToTheme, readDarkTheme, serverDarkTheme);
  // The blocking script in the layout stamps data-theme before the first paint,
  // so the button reads the document instead of holding its own copy of the
  // theme: no wrong icon on the first frame, and nothing to re-sync on hydration.
  const toggleTheme = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("portfolio-theme", next); } catch {}
  };
  const [hue, setHue] = useState(12);
  const [chroma, setChroma] = useState(88);
  const [light, setLight] = useState(58);
  const [gamut, setGamut] = useState<"P3" | "sRGB">("P3");
  const [kelvin, setKelvin] = useState(WARM_KELVIN);
  const [emailCopied, setEmailCopied] = useState(false);
  const copyEmail = async () => {
    const address = "hello@ahmetefe.dev";
    let copied = false;
    try {
      await navigator.clipboard.writeText(address);
      copied = true;
    } catch {
      // Older browsers and unfocused or embedded frames refuse the async
      // clipboard, so fall back to copying a selection.
      const field = document.createElement("textarea");
      field.value = address;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      try { copied = document.execCommand("copy"); } catch {}
      field.remove();
    }
    if (!copied) return;
    setEmailCopied(true);
    setTimeout(() => setEmailCopied(false), 2000);
  };
  const [gallery, setGallery] = useState<"editorial" | "contact-sheet">("editorial");
  const [medium, setMedium] = useState("All");
  const [photoCollection, setPhotoCollection] = useState("All frames");
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);
  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const closeLightbox = useCallback(() => setSelectedPhoto(null), []);
  const theme = useMemo(() => {
    const paperLight = Math.round(88 + (light - 42) * 0.27);
    const imageSaturation = (0.25 + chroma / 100 * (gamut === "P3" ? 1.25 : 0.72)).toFixed(2);
    const imageBrightness = (0.84 + (light - 42) * 0.012).toFixed(2);
    const accentChroma = Math.round(Math.max(18, chroma * (gamut === "P3" ? 1 : 0.62)));
    // Warm paper leans amber and cool paper leans blue; the tint fades to a
    // neutral grey at 5000K instead of flipping between two fixed papers.
    const tint = kelvinTint(kelvin);
    const warm = tint >= 0;
    const strength = Math.abs(tint);
    const paperHue = warm ? 42 : 205;
    const paperSaturation = (warm ? 24 : 20) * strength;
    // Grade the accent down only as far as legibility needs: 3:1 behind display
    // type, 4.5:1 behind running text. A palette that already passes is left alone.
    const paperLuminance = hslLuminance(paperHue, paperSaturation, paperLight);
    const darkChroma = Math.max(28, accentChroma - 10);
    const displayLight = Math.min(light, readableLightness(hue, accentChroma, paperLuminance, 3.05));
    const textLight = Math.min(light, readableLightness(hue, accentChroma, paperLuminance, 4.6));
    return {
      "--live-hue": hue,
      "--live-chroma": `${Math.max(30, chroma)}%`,
      "--live-light": `${light}%`,
      "--accent": `hsl(${hue} ${accentChroma}% ${light}%)`,
      "--accent-soft": `hsl(${hue} ${Math.max(24, accentChroma - 24)}% ${Math.min(94, light + 27)}%)`,
      "--accent-dark": `hsl(${hue} ${darkChroma}% ${Math.min(Math.max(16, light - 34), readableLightness(hue, darkChroma, paperLuminance, 4.6))}%)`,
      "--accent-display": `hsl(${hue} ${accentChroma}% ${displayLight}%)`,
      "--accent-text": `hsl(${hue} ${accentChroma}% ${textLight}%)`,
      "--muted": `hsl(45 7% ${readableLightness(45, 7, paperLuminance, 4.6)}%)`,
      "--paper": `hsl(${paperHue} ${paperSaturation.toFixed(1)}% ${paperLight}%)`,
      "--ink": `hsl(${warm ? 55 : 202} ${(14 * strength).toFixed(1)}% ${Math.max(7, 18 - (light - 42) * 0.23)}%)`,
      // Near-black leaves almost no room for chroma, so the dark theme is lifted
      // a little and carries more saturation; the tint then also reaches the ink,
      // the rules and every color-mix surface built on the paper.
      "--night-paper": `hsl(${warm ? 26 : 210} ${((warm ? 17 : 19) * strength).toFixed(1)}% ${(5 + (light - 58) * 0.08).toFixed(2)}%)`,
      "--night-ink": `hsl(${warm ? 40 : 208} ${((warm ? 24 : 20) * strength).toFixed(1)}% 93%)`,
      "--night-muted": `hsl(${warm ? 36 : 214} ${((warm ? 11 : 13) * strength).toFixed(1)}% 68%)`,
      "--night-line": `hsl(${warm ? 34 : 206} ${(40 * strength).toFixed(1)}% ${warm ? 82 : 84}% / .22)`,
      "--photo-saturation": imageSaturation,
      "--photo-brightness": imageBrightness,
      "--photo-warmth": warm ? `sepia(${(0.08 * strength).toFixed(3)})` : `hue-rotate(${(8 * strength).toFixed(1)}deg)`,
      "--gamut-force": gamut === "P3" ? "1" : ".76",
    } as CSSProperties;
  }, [hue, chroma, light, gamut, kelvin]);

  const visiblePhotos = useMemo(() => {
    const sequence = medium === "Digital" ? digitalPhotos
      : medium === "All" && photoCollection === "All frames" ? orderedPhotos : photos;
    return sequence.filter(photo => {
      if (medium === "Film" && !photo.film) return false;
      if (photoCollection === "All frames") return true;
      if (photoCollection === "The Alps") return photo.location.includes("Jungfrau");
      if (photoCollection === "Istanbul") return photo.location.includes("Istanbul");
      return !/Jungfrau|Istanbul/.test(photo.location);
    });
  }, [photoCollection, medium]);
  const displayedPhotos = showAllPhotos ? visiblePhotos : visiblePhotos.slice(0, 12);
  const navigatePhoto = useCallback((direction: number) => setSelectedPhoto(current => {
    const index = visiblePhotos.findIndex(photo => photo.id === current?.id);
    return visiblePhotos[(index + direction + visiblePhotos.length) % visiblePhotos.length];
  }), [visiblePhotos]);

  return (
    <div className={`site-shell gamut-${gamut.toLowerCase()}`} style={theme}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navigation>
        <ColorLab
          hue={hue}
          chroma={chroma}
          light={light}
          kelvin={kelvin}
          setHue={setHue}
          setChroma={setChroma}
          setLight={setLight}
          setGamut={setGamut}
          setKelvin={setKelvin}
        />
        <button className="theme-toggle" type="button" onClick={toggleTheme} aria-label="Dark mode" aria-pressed={isDark} title={isDark ? "Switch to light mode" : "Switch to dark mode"}>
          <svg className="theme-icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></svg>
          <svg className="theme-icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z" /></svg>
        </button>
      </Navigation>

      <main id="main-content" tabIndex={-1}>
        <section className={quoteStyles.profile} id="profile">
          <SensorField />
          <div className={quoteStyles.intro}>
            <h1>Ahmet Efe <em>Serdar.</em></h1>
            <p>I build backend systems at Midas and study computer graphics and visual computing at ETH Zürich.</p>
            <p>When I’m away from my desk, I take my camera out on the streets of Zürich, Istanbul and the places in between.</p>
          </div>
          <figure className={quoteStyles.print}>
            {profilePhoto ? (
              <>
                <button type="button" aria-label={`Enlarge photograph: ${profilePhoto.alt}`} onClick={() => {
                  setPhotoCollection("All frames");
                  setMedium("All");
                  setSelectedPhoto(profilePhoto);
                }}>
                  <Image src={profilePhoto.src} alt={profilePhoto.alt} width={profilePhoto.width} height={profilePhoto.height}
                    loader={frameLoader} sizes="(max-width: 760px) 92vw, min(40vw, 580px)" loading="eager" fetchPriority="high" />
                </button>
                <figcaption>
                  <span>{profilePhoto.location}</span>
                  <span>{profilePhoto.captured} · {profilePhoto.camera}</span>
                </figcaption>
              </>
            ) : <div className={quoteStyles.placeholder} aria-hidden="true" />}
          </figure>
          <blockquote className={quoteStyles.reflection}>
            <p>Photography teaches me that gaining something means letting something go. Better quality can mean more weight; convenience can mean less flexibility. Having it all costs money. Wait until you’re ready, and you miss the moment. Wait for perfection, and you miss the fun.</p>
          </blockquote>
        </section>

        <Journey />

        <section className="thesis thesis-reflow" id="thesis">
          <div className="section-heading thesis-heading">
            <div className="section-marker light"><span>03</span><p>Bachelor thesis</p></div>
            <h2>Embroidery-aware<br /><em>segmentation.</em></h2>
            <p>Computational Design Lab, ETH Zürich · 2024–2025. Image segmentation for directionality-aware embroidery.</p>
          </div>

          <div className="thesis-feature thesis-feature-real">
            <div className="thesis-overview">
              <div><span>01 / Problem</span><h3>Images aren’t stitch plans.</h3><p>Tiny color islands and fragmented regions interrupt the direction and flow of embroidery.</p></div>
              <div><span>02 / Approach</span><h3>Merge with structure.</h3><p>Combine neighboring superpixels using color variation and boundary evidence, then organize the regions into a hierarchy.</p></div>
              <div><span>03 / Result</span><h3>Regions ready for thread.</h3><p>Export layered polygons and direction hints for the next stage of the embroidery pipeline.</p></div>
            </div>
            <div className="stitch-stage" aria-label="From an input image to segmented regions and an embroidery preview">
              <Image className="stitch-image" src="/thesis/teaser.webp" alt="A bird transformed from a flat image through superpixel segmentation into a direction-aware embroidered rendering" width={2400} height={721} sizes="94vw" loading="lazy" unoptimized />
            </div>
            <div className="stitch-labels" aria-hidden="true"><span>01 · Source image</span><span>02 · Segmented regions</span><span>03 · Embroidery preview</span></div>
            <div className="thesis-copy thesis-copy-grid">
              <p className="thesis-lede">A computer-graphics pipeline that prepares images to become directional thread.</p>
              <div>
                <p>
                  A region that looks plausible on screen is not necessarily a good
                  region to stitch. Fragmented color islands create unwanted jumps;
                  too many tiny regions break up smooth flow. My thesis explores how
                  segmentation can preserve boundaries, internal color variation,
                  and nested detail for two-tone, directional embroidery.
                </p>
              </div>
              <div>
                <p>
                  Starting with SLIC superpixels, I greedily merge neighboring regions
                  using perceptual color, PCA-based color variation, and boundary
                  evidence. The resulting polygons form a containment hierarchy,
                  exported as one LabelMe JSON per depth with automatic direction
                  hints for the downstream embroidery system of Liu et al.
                </p>
                <a className="text-link" href="https://github.com/ahmetefeserdar/Embroidery" target="_blank" rel="noreferrer">
                  Explore the thesis on GitHub <Arrow diagonal />
                </a>
              </div>
            </div>
          </div>
          <MergeEnergy />
          <div className="thesis-findings">
            <div><span className="eyebrow">From regions to thread</span><h3>A hierarchy, not just a mask.</h3><p>Cleaned polygons are organized by containment, so background regions can be stitched before their nested details. Shape-derived inner chords provide initial direction hints, connecting image segmentation to the next stage of pattern generation.</p></div>
            <div><span className="eyebrow">What the comparisons showed</span><h3>Coherence matters.</h3><p>Qualitative comparisons with K-means, raw SLIC, and simulated detector masks showed more cohesive regions and smoother stitch-flow previews. Fine textures, image-dependent thresholds, and robust polygon conversion remain challenges; automatic direction hints can still benefit from manual refinement.</p></div>
          </div>
        </section>

        <LensesProject />

        <section className="photography photo-room" id="photography">
          <div className="photography-head">
            <div className="section-marker"><span>04</span><p>Photography</p></div>
            <div>
              <h2>Selected <em>photographs.</em></h2>
              <p>From the Jungfrau region to the streets of Zürich and Istanbul. I took these with my Sony A7C, iPhone and Minolta XD.</p>
            </div>
            <div className="photo-controls">
              <div className="view-toggle" role="group" aria-label="Gallery layout">
                <button type="button" className={gallery === "editorial" ? "active" : ""} onClick={() => setGallery("editorial")} aria-pressed={gallery === "editorial"}>Gallery</button>
                <button type="button" className={gallery === "contact-sheet" ? "active" : ""} onClick={() => setGallery("contact-sheet")} aria-pressed={gallery === "contact-sheet"}>Contact sheet</button>
              </div>
            </div>
          </div>

          <div className="gallery-toolbar">
            <div className="collection-filters" role="group" aria-label="Photo collection">
              {["All frames", "The Alps", "Swiss cities", "Istanbul"].map(collection => (
                <button type="button" key={collection} aria-pressed={photoCollection === collection}
                  onClick={() => {
                    setPhotoCollection(collection);
                    if (medium === "Film" && (collection === "The Alps" || collection === "Istanbul")) setMedium("All");
                    setShowAllPhotos(false);
                  }}>{collection}</button>
              ))}
            </div>
            <div className={galleryStyles.medium} role="group" aria-label="Photographic medium">
              {["All", "Digital", "Film"].map(value => (
                <button type="button" key={value} aria-pressed={medium === value}
                  onClick={() => {
                    setMedium(value);
                    if (value === "Film" && photoCollection !== "Swiss cities") setPhotoCollection("All frames");
                    setShowAllPhotos(false);
                  }}>{value}</button>
              ))}
            </div>
            <p aria-live="polite">{visiblePhotos.length} photographs</p>
          </div>
          {medium === "Film" && (
            <p className={galleryStyles.roll}>I shot my first roll of film in Winterthur on 30 October 2026, from the afternoon light to the glow of the street lamps.</p>
          )}


          {gallery === "editorial" ? (
            <div className={galleryStyles.gallery} id="portfolio">
              {displayedPhotos.map(photo => (
                <button type="button" className={galleryStyles.print} style={{ "--ratio": photo.width / photo.height } as CSSProperties} key={photo.id} onClick={() => setSelectedPhoto(photo)}
                  aria-label={`Open frame ${photo.id}: ${photo.alt}`}>
                  <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height}
                    sizes="(max-width: 850px) 46vw, min(28vw, 406px)" loader={frameLoader} loading="lazy" draggable={false} />
                  <span><em>{photo.location}</em><small>{photo.captured}</small></span>
                </button>
              ))}
            </div>
          ) : (
          <div className="photo-grid contact-sheet" id="portfolio">
            {displayedPhotos.map((photo) => (
              <button className="photo-card" type="button" key={photo.id} onClick={() => setSelectedPhoto(photo)} aria-label={`Open frame ${photo.id}: ${photo.alt}`}>
                <span>{String(photo.id).padStart(2, "0")}</span>
                <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(max-width: 700px) 46vw, (max-width: 980px) 30vw, min(22vw, 330px)" loader={frameLoader} loading="lazy" draggable={false} />
                <small className="photo-place">{photo.location}<span className="photo-date"> · {photo.captured}</span></small>
                <small className="photo-exif"><b>{photo.focalLength}</b>{photo.film && <b>{photo.film.stock}</b>}{photo.aperture && <b>{photo.aperture}</b>}{photo.shutter && <b>{photo.shutter}s</b>}{photo.iso != null && <b>ISO {photo.iso}</b>}</small>
                <small className="view-frame">View frame ↗</small>
              </button>
            ))}
          </div>
          )}
          {visiblePhotos.length > 12 && <div className="gallery-expansion"><p>{displayedPhotos.length} of {visiblePhotos.length} photographs</p><button type="button" aria-expanded={showAllPhotos} onClick={() => { setShowAllPhotos(!showAllPhotos); if(showAllPhotos) document.getElementById("photography")?.scrollIntoView({behavior:"instant"}); }}>{showAllPhotos ? "Back to selected frames" : `Show all ${visiblePhotos.length} photographs`}</button></div>}
          <GearDisplay />


        </section>

        <section className={contact.section} id="contact" aria-labelledby="contact-title">
          <div>
            <p className={contact.label}>Contact</p>
            <h2 id="contact-title">Get in <em>touch.</em></h2>
            <div className={contact.email}>
              <a href="mailto:hello@ahmetefe.dev">hello@ahmetefe.dev</a>
              <button type="button" onClick={copyEmail} aria-label="Copy email address">{emailCopied ? "Copied ✓" : "Copy"}</button>
              <span className="sr-only" role="status">{emailCopied ? "Email address copied" : ""}</span>
            </div>
          </div>
          <div className={contact.social}>
            <a href="https://github.com/ahmetefeserdar" target="_blank" rel="noreferrer">GitHub <Arrow diagonal /></a>
            <a href="https://www.linkedin.com/in/ahmetefeserdar/" target="_blank" rel="noreferrer">LinkedIn <Arrow diagonal /></a>
          </div>
        </section>
      </main>

      <footer className={contact.footer}>
        <span suppressHydrationWarning>© {new Date().getFullYear()} Ahmet Efe Serdar</span>
        <span>Zürich · Istanbul</span>
        <a href="#profile">Back to top ↑</a>
      </footer>

      {selectedPhoto && <Lightbox photo={selectedPhoto} onClose={closeLightbox} onNavigate={navigatePhoto} position={visiblePhotos.findIndex(photo => photo.id === selectedPhoto.id) + 1} total={visiblePhotos.length} />}
    </div>
  );
}
