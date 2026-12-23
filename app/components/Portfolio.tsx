"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { CSSProperties, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { photos, orderedPhotos, profileFrames, type Photo } from "../data/photos";
import frameLoader from "../lib/frame-loader";
import { WARM_KELVIN, hslLuminance, kelvinTint, readableLightness } from "../lib/color";
import SensorField from "./SensorField";
import Navigation from "./Navigation";
import ThemeToggle from "./ThemeToggle";
import MergeEnergy from "./MergeEnergy";
import { frameKey, go, useArchive } from "../lib/archiveLinks";
import Gallery from "./Gallery";
import contact from "./Contact.module.css";
import GearDisplay from "./GearDisplay";
import LensesProject from "./LensesProject";
import Journey from "./Journey";
import ColorLab from "./ColorLab";
import quoteStyles from "./ProfileQuote.module.css";

const Lightbox = dynamic(() => import("./Lightbox"), { ssr: false });

function chooseProfilePhoto(current?: Photo) {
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
  const pool = candidates.filter(photo => photo.src !== (current?.src ?? previous));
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

export default function Portfolio() {
  const initialPhoto = useSyncExternalStore(subscribeToVisit, readVisitPhoto, serverPhoto);
  const [shuffled, setShuffled] = useState<Photo | null>(null);
  const profilePhoto = shuffled ?? initialPhoto;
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
  const { path, photo: selectedPhoto, shoot } = useArchive();
  const viewing = Boolean(selectedPhoto);
  const wasViewing = useRef(false);
  const [context, setContext] = useState<{ path: string; frames: Photo[] } | null>(null);
  const gearFrames = path.startsWith("gear/") ? orderedPhotos.filter(p =>
    [p.camera, p.lens].some(name => name && "gear/" + encodeURIComponent(name) === path)) : null;
  const candidates = context?.path === path ? context.frames : shoot?.frames ?? gearFrames ?? orderedPhotos;
  const visiblePhotos = selectedPhoto && !candidates.includes(selectedPhoto) ? orderedPhotos : candidates;

  useEffect(() => {
    const returning = wasViewing.current;
    wasViewing.current = viewing;
    if (viewing || returning) return;
    if (path === "collections" || path === "film" || path.startsWith("roll/") || path === "map" || path.startsWith("gear/") || shoot) {
      document.getElementById("portfolio")?.scrollIntoView({ behavior: "instant" });
    }
  }, [path, shoot, viewing]);

  function openPhoto(photo: Photo, frames: Photo[], base = "portfolio") {
    setContext({ path: base, frames });
    go(base + "/photo/" + frameKey(photo), false, true);
  }

  function closeLightbox() {
    if (history.state?.openedHere) history.back();
    else {
      go(path, true);
      document.getElementById(path === "profile" ? "profile" : "portfolio")?.scrollIntoView({ behavior: "instant" });
    }
  }

  function navigatePhoto(direction: number) {
    if (!selectedPhoto) return;
    const index = visiblePhotos.indexOf(selectedPhoto);
    const next = visiblePhotos[(index + direction + visiblePhotos.length) % visiblePhotos.length];
    go(path + "/photo/" + frameKey(next), true, Boolean(history.state?.openedHere));
  }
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
        <ThemeToggle />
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
                  openPhoto(profilePhoto, orderedPhotos, "profile");
                }}>
                  <Image src={profilePhoto.src} alt={profilePhoto.alt} width={profilePhoto.width} height={profilePhoto.height}
                    loader={frameLoader} sizes="(max-width: 760px) 92vw, min(40vw, 580px)" loading="eager" fetchPriority="high" />
                </button>
                <figcaption aria-live="polite">
                  <span>{profilePhoto.location}</span>
                  <span>{profilePhoto.captured} · {profilePhoto.camera}</span>
                  <button type="button" className={quoteStyles.shuffle} aria-label="Shuffle profile photograph"
                    title="Show another photograph" onClick={() => setShuffled(chooseProfilePhoto(profilePhoto))}>
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-4m4-5c1-2 2-3 4-3h3m-3-3 3 3-3 3" />
                    </svg>
                  </button>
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
                  Explore the thesis on GitHub<span className="sr-only"> (opens in a new tab)</span>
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
              <h2>My <em>photographs.</em></h2>
              <p>From the Jungfrau region to the streets of Zürich and Istanbul. I took these with my Sony A7C, iPhone and Minolta XD.</p>
            </div>
          </div>
          <Gallery onOpen={openPhoto} />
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
            <a href="https://github.com/ahmetefeserdar" target="_blank" rel="noreferrer">GitHub<span className="sr-only"> (opens in a new tab)</span></a>
            <a href="https://www.linkedin.com/in/ahmetefeserdar/" target="_blank" rel="noreferrer">LinkedIn<span className="sr-only"> (opens in a new tab)</span></a>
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
