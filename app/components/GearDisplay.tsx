import Image from "next/image";
import styles from "./GearDisplay.module.css";

const kit = [
  { id: "camera", category: "Camera", name: "Sony A7C", detail: "Silver · full-frame mirrorless", width: 144, height: 52 },
  { id: "sony", category: "Zoom lens", name: "Sony FE 28–60mm", detail: "The compact kit zoom", width: 144, height: 144 },
  { id: "viltrox", category: "Prime lens", name: "Viltrox 40mm ƒ/2.5", detail: "A small everyday prime", width: 132, height: 144 },
  { id: "phone", category: "Everyday camera", name: "iPhone 14 Pro Max", detail: "Silver · always within reach", width: 71, height: 144 },
  { id: "strap", category: "Wrist strap", name: "PGYTECH Wrist Strap Air", detail: "Oak Grey", width: 24, height: 144 },
];

export default function GearDisplay() {
  return (
    <section className={styles.gear} id="gear" aria-labelledby="gear-title">
      <header className={styles.heading}>
        <p className={styles.eyebrow}>Camera gear</p>
        <h3 id="gear-title">What I shoot <em>with.</em></h3>
      </header>
      <ul className={styles.items}>
        {kit.map((gear) => (
          <li key={gear.id} className={styles.item}>
            <span className={styles.thumbnail}>
              <Image src={`/gear/icons/${gear.id}.webp`} alt="" width={gear.width} height={gear.height} loading="lazy" unoptimized />
            </span>
            <div className={styles.text}>
              <span className={styles.category}>{gear.category}</span>
              <h4>{gear.name}</h4>
              <p>{gear.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
