import Image from "next/image";
import { photos } from "../data/photos";
import ArrowButton from "./ArrowButton";
import styles from "./GearDisplay.module.css";

type Gear = {
  id: string;
  iconRevision?: string;
  name: string;
  detail: string;
  width: number;
  height: number;
};

const systems = [
  {
    camera: { id: "camera", name: "Sony A7C", detail: "Digital · Silver · Sony E mount", width: 144, height: 52 },
    lenses: [
      { id: "sony-2070g", iconRevision: "3c2b158", name: "Sony FE 20–70mm F4 G", detail: "At 20mm I can fit more of a narrow street into the frame.", width: 144, height: 97 },
      { id: "sony", name: "Sony FE 28–60mm", detail: "For days when I want to keep the camera small and light.", width: 144, height: 144 },
      { id: "viltrox", name: "Viltrox 40mm ƒ/2.5", detail: "One focal length for a walk. I move closer instead of zooming in.", width: 132, height: 144 },
    ],
  },
  {
    camera: { id: "minolta-xd", name: "Minolta XD", detail: "35mm film · Black · Minolta SR mount", width: 144, height: 103, page: "/minolta-xd" },
    lenses: [
      { id: "minolta-md50", name: "Minolta MD 50mm ƒ/1.4", detail: "My lens for 35mm film. I set the aperture and focus by hand.", width: 134, height: 144 },
    ],
  },
];

const phone: Gear = { id: "phone", name: "iPhone 14 Pro Max", detail: "Silver · Built-in lenses", width: 71, height: 144 };
const straps: Gear[] = [
  { id: "strap", name: "PGYTECH Wrist Strap Air", detail: "Oak Grey", width: 24, height: 144 },
  { id: "shoulder-strap", name: "PGYTECH Camera Shoulder Strap", detail: "Rock Grey", width: 52, height: 144 },
];

function Thumbnail({ gear }: { gear: Gear }) {
  const revision = gear.iconRevision ? "?rev=" + gear.iconRevision : "";
  return (
    <span className={styles.thumbnail}>
      <Image src={`/gear/icons/${gear.id}.webp${revision}`} alt="" width={gear.width} height={gear.height} loading="lazy" unoptimized />
    </span>
  );
}

function GearLink({ gear }: { gear: Gear }) {
  const name = gear.name.replace("ƒ", "f");
  const frames = photos.filter(p => p.camera === name || p.lens === name);
  if (!frames.length) return gear.name;
  return <a className={styles.link} href={"#gear/" + encodeURIComponent(name)}
    aria-label={`${gear.name}, view ${frames.length} ${frames.length === 1 ? "photo" : "photos"}`}>{gear.name} <span>{frames.length} {frames.length === 1 ? "photo" : "photos"}</span></a>;
}

function GearItem({ gear }: { gear: Gear }) {
  return (
    <li className={styles.item}>
      <Thumbnail gear={gear} />
      <div className={styles.text}>
        <p className={styles.name}>
          <GearLink gear={gear} />
          {gear.id === "sony-2070g" && <span className={styles.main}>Main lens</span>}
        </p>
        <p className={styles.detail}>{gear.detail}</p>
      </div>
    </li>
  );
}

export default function GearDisplay() {
  return (
    <section className={styles.gear} id="gear" aria-labelledby="gear-title">
      <header className={styles.heading}>
        <p className="eyebrow">Camera gear</p>
        <h3 id="gear-title">What I shoot <em>with.</em></h3>
      </header>
      <div className={styles.groups}>
        {systems.map(({ camera, lenses }) => (
          <section key={camera.id} className={styles.system} aria-labelledby={`gear-${camera.id}`}>
            <header className={styles.camera}>
              <Thumbnail gear={camera} />
              <div className={styles.text}><h4 id={`gear-${camera.id}`}><GearLink gear={camera} /></h4><p className={styles.detail}>{camera.detail}</p>{camera.page && <div className={styles.explore}><ArrowButton look="small" href={camera.page}>Take it apart in 3D</ArrowButton></div>}</div>
            </header>
            <p className={`eyebrow ${styles.lensLabel}`}>{camera.name} {lenses.length === 1 ? "lens" : "lenses"}</p>
            <ul className={styles.items}>{lenses.map(lens => <GearItem key={lens.id} gear={lens} />)}</ul>
          </section>
        ))}
        <section className={styles.support} aria-labelledby="everyday-gear-title">
          <h4 id="everyday-gear-title" className="eyebrow">Everyday camera</h4>
          <ul className={styles.items}><GearItem gear={phone} /></ul>
        </section>
        <section className={styles.support} aria-labelledby="accessory-gear-title">
          <h4 id="accessory-gear-title" className="eyebrow">Straps</h4>
          <ul className={styles.items}>{straps.map(strap => <GearItem key={strap.id} gear={strap} />)}</ul>
        </section>
      </div>
    </section>
  );
}
