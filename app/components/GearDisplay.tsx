import Image from "next/image";
import Link from "next/link";
import { photos } from "../data/photos";
import styles from "./GearDisplay.module.css";

type Gear = {
  id: string;
  iconRevision?: string;
  name: string;
  detail: string;
  width: number;
  height: number;
  model?: string;
};

const systems = [
  {
    camera: { id: "camera", name: "Sony A7C", detail: "Digital · Silver · Sony E mount", width: 144, height: 52 },
    lenses: [
      { id: "sony-2070g", iconRevision: "3c2b158", name: "Sony FE 20–70mm F4 G", detail: "My main lens. At 20mm I can fit more of a narrow street into the frame.", width: 144, height: 97 },
      { id: "sony", name: "Sony FE 28–60mm", detail: "For days when I want to keep the camera small and light.", width: 144, height: 144 },
      { id: "viltrox", name: "Viltrox 40mm ƒ/2.5", detail: "One focal length for a walk. I move closer instead of zooming in.", width: 132, height: 144 },
    ],
  },
  {
    camera: { id: "minolta-xd", name: "Minolta XD", detail: "35mm film · Black · Minolta SR mount", width: 144, height: 103, model: "/minolta-xd" },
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

/* Names and details are plain text. Only these links open something, and each says what. */
function GearLinks({ gear }: { gear: Gear }) {
  const name = gear.name.replace("ƒ", "f");
  const count = photos.filter(p => p.camera === name || p.lens === name).length;
  if (!count && !gear.model) return null;
  const see = `See ${count} ${count === 1 ? "photo" : "photos"}`;
  return (
    <p className={styles.links}>
      {count > 0 && <a href={"#gear/" + encodeURIComponent(name)} aria-label={`${see} taken with the ${gear.name}`}>{see}<span aria-hidden="true">↑</span></a>}
      {gear.model && <Link href={gear.model} aria-label={`Open in 3D: ${gear.name}`}>Open in 3D<span aria-hidden="true">→</span></Link>}
    </p>
  );
}

function GearItem({ gear }: { gear: Gear }) {
  return (
    <div className={styles.item}>
      <Thumbnail gear={gear} />
      <div className={styles.text}>
        <p className={styles.name}>{gear.name}</p>
        <p className={styles.detail}>{gear.detail}</p>
        <GearLinks gear={gear} />
      </div>
    </div>
  );
}

export default function GearDisplay() {
  return (
    <section className={styles.gear} id="gear" aria-labelledby="gear-title">
      <header className={styles.heading}>
        <p className="eyebrow">Camera gear</p>
        <h3 id="gear-title">What I shoot <em>with.</em></h3>
      </header>
      {/* One row per camera, with its lenses beside it, so every row shares the same two columns. */}
      <ul className={styles.rows}>
        {systems.map(({ camera, lenses }) => (
          <li key={camera.id} className={styles.row}>
            <GearItem gear={camera} />
            <ul className={styles.lenses} aria-label={`${camera.name} ${lenses.length === 1 ? "lens" : "lenses"}`}>
              {lenses.map(lens => <li key={lens.id}><GearItem gear={lens} /></li>)}
            </ul>
          </li>
        ))}
        <li className={styles.row}><GearItem gear={phone} /></li>
        <li className={styles.row}>{straps.map(strap => <GearItem key={strap.id} gear={strap} />)}</li>
      </ul>
    </section>
  );
}
