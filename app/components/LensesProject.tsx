import Image from "next/image";
import styles from "./LensesProject.module.css";

export default function LensesProject() {
  return (
    <section className={styles.project} id="lenses-fyi" aria-labelledby="lenses-project-title">
      <div className={styles.copy}>
        <p className={styles.eyebrow}>Side project · Photography &amp; software</p>
        <h2 id="lenses-project-title">lenses<span>.fyi</span></h2>
        <p className={styles.description}>
          I built lenses.fyi to make camera gear easier to research. Find lenses
          that fit your camera, compare their specifications, and see their
          relative size in drawings generated from real dimensions.
        </p>
        <p className={styles.note}>
          Behind the catalogue, a Python pipeline reconciles open datasets and
          manufacturer evidence, keeping source links and disagreements visible
          for individual specifications.
        </p>
        <ul className={styles.stack} aria-label="Built with">
          <li>JavaScript</li><li>Python</li><li>SVG</li><li>Cloudflare Pages</li>
        </ul>
        <a className={styles.visit} href="https://lenses.fyi/" target="_blank" rel="noopener noreferrer">
          Explore lenses.fyi <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
        </a>
      </div>
      <a className={styles.preview} href="https://lenses.fyi/" target="_blank" rel="noopener noreferrer" aria-label="Visit lenses.fyi (opens in a new tab)">
        <div className={styles.previewBar} aria-hidden="true"><svg className={styles.siteIcon} viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></svg>lenses.fyi<span>Lens finder &amp; comparison</span></div>
        <Image src="/projects/lenses-fyi.webp" alt="Lenses.fyi showing camera compatibility, lens filters, and lens cards with dimensions and specifications" width={1163} height={944} sizes="(max-width: 760px) 90vw, 42vw" loading="lazy" unoptimized />
      </a>
    </section>
  );
}
