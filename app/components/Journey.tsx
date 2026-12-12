"use client";

import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import styles from "./Journey.module.css";

const monthNumber = (date: string) => {
  const [year, month] = date.split("-").map(Number);
  return year * 12 + month - 1;
};

const timelineStart = monthNumber("2021-09");
const timelinePivot = monthNumber("2024-09");
const journeyItems = [
  {
    id: "midas",
    period: "Jun 2026 — now",
    place: "Midas · Global Trade",
    title: "Software Engineer",
    detail: "I build backend services for US and European markets using Java, Spring and GraphQL. I joined Midas as an intern and became a software engineer in September 2026. I now work part-time alongside my master’s.",
    kind: "work",
    startDate: "2026-06",
    endDate: null,
    short: "Midas",
  },
  {
    id: "masters",
    period: "2025 — now",
    place: "ETH Zürich",
    title: "M.Sc. Computer Science",
    detail: "I study how computers form images, interpret scenes and represent motion. My focus at ETH is Visual & Interactive Computing, with courses in graphics, computer vision and geometry processing.",
    kind: "education",
    startDate: "2025-09",
    endDate: null,
    short: "ETH M.Sc.",
  },
  {
    id: "tutoring",
    period: "Jan 2025 — Jun 2026",
    place: "Private tutoring · Zürich",
    title: "STEM Tutor",
    detail: "I tutored two Kantonsschule students in Zürich, mostly in mathematics. We also worked through problems in physics, chemistry and biology, breaking each one down into smaller steps.",
    kind: "work",
    startDate: "2025-01",
    endDate: "2026-06",
    short: "Tutoring",
  },
  {
    id: "outlier",
    period: "Dec 2024 — Jun 2026",
    place: "Outlier AI · Remote",
    title: "Mathematics Consultant",
    detail: "I wrote mathematical reasoning problems for AI models and reviewed their answers. I checked where the reasoning went wrong and worked with the team to improve the quality and safety of responses.",
    kind: "work",
    startDate: "2024-12",
    endDate: "2026-06",
    short: "Outlier AI",
  },
  {
    id: "habee",
    period: "May — Jul 2025",
    place: "HABEE Solutions · Zug",
    title: "Software Engineering Intern",
    detail: "I maintained internal software and built tools to automate repetitive tasks for the team in Zug.",
    kind: "work",
    startDate: "2025-05",
    endDate: "2025-07",
    short: "HABEE",
  },
  {
    id: "bachelors",
    period: "2021 — 2025",
    place: "ETH Zürich",
    title: "B.Sc. Computer Science",
    detail: "I studied algorithms, systems programming and machine learning, alongside courses in visual computing and human–computer interaction. For my thesis, I explored how to turn an image into regions that could be embroidered.",
    kind: "education",
    startDate: "2021-09",
    endDate: "2025-09",
    short: "ETH B.Sc.",
  },
];

// The static export has no visitor clock. Read it once when the page hydrates.
const subscribe = () => () => {};
const serverMonth = () => monthNumber("2026-12");
const currentMonth = () => {
  const today = new Date();
  return today.getFullYear() * 12 + today.getMonth();
};

const logos: Record<string, string> = {
  midas: "midas.png",
  masters: "eth.svg",
  bachelors: "eth.svg",
  outlier: "outlier-wordmark.svg",
  habee: "habee-wordmark.svg",
};

export default function Journey() {
  const [index, setIndex] = useState(0);
  const active = journeyItems[index];
  const end = Math.max(useSyncExternalStore(subscribe, currentMonth, serverMonth), monthNumber("2026-09"));
  // Compress the first three years so the later, overlapping roles stay legible.
  const position = (date: string) => {
    const month = monthNumber(date);
    return month <= timelinePivot
      ? 42 * (month - timelineStart) / (timelinePivot - timelineStart)
      : 42 + 58 * (month - timelinePivot) / (end - timelinePivot);
  };
  const ticks: { label: string; left: number }[] = [];
  for (let year = 2021; position(year + "-09") < 92; year++) {
    ticks.push({ label: String(year), left: position(year + "-09") });
  }
  ticks.push({ label: "Now", left: 100 });

  function step(direction: number) {
    setIndex(current => (current + direction + journeyItems.length) % journeyItems.length);
  }

  return (
    <section className={styles.journey} id="journey" aria-labelledby="journey-title">
      <div className={styles.inner} id="chapters">
        <div className="section-marker"><span>02</span><p>Journey</p></div>
        <div className={styles.heading}>
          <h2 id="journey-title">Work <em>&amp; study.</em></h2>
          <p>Select a role or degree to read about it.</p>
        </div>
        <div className={styles.timeline} role="group" aria-label="Education and work since September 2021">
          <div className={styles.axis} aria-hidden="true">
            <small>2021–24 compressed</small>
            {ticks.map(tick => <span key={tick.label} style={{ left: tick.left + "%" }}>{tick.label !== "Now" && <b>Sep </b>}{tick.label}</span>)}
          </div>
          {["education", "work"].map(kind => (
            <div key={kind} className={styles.lane} data-kind={kind}>
              <h3 className="eyebrow">{kind === "education" ? "Education" : "Experience"}</h3>
              {journeyItems.filter(item => item.kind === kind)
                .sort((a, b) => monthNumber(a.startDate) - monthNumber(b.startDate))
                .map(item => {
                  const start = position(item.startDate);
                  const finish = item.endDate ? position(item.endDate) : 100;
                  return (
                    <button key={item.id} className={styles.track} type="button"
                      aria-label={item.short + ", " + item.period}
                      aria-pressed={active === item} aria-controls="journey-detail"
                      onClick={() => setIndex(journeyItems.indexOf(item))}>
                      <span className={styles.label}>{item.short}</span>
                      <span className={styles.plot} aria-hidden="true">
                        {ticks.map(tick => <i key={tick.label} style={{ left: tick.left + "%" }} />)}
                        <span className={styles.bar} style={{ left: start + "%", width: finish - start + "%" }}>
                          {item.id === "bachelors" && (
                            <span className={styles.thesis} style={{
                              left: 100 * (position("2024-10") - start) / (finish - start) + "%",
                              width: 100 * (position("2025-05") - position("2024-10")) / (finish - start) + "%",
                            }}>Thesis</span>
                          )}
                          {!item.endDate && <span className={styles.now} />}
                        </span>
                      </span>
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
        <div className={styles.controls}>
          <span className="eyebrow">{active.endDate ? "Previously" : "Currently"}</span>
          <span className={styles.count}>{String(index + 1).padStart(2, "0")} / {String(journeyItems.length).padStart(2, "0")}</span>
          {[-1, 1].map(direction => (
            <button key={direction} type="button" onClick={() => step(direction)}
              aria-label={direction === 1 ? "Next chapter" : "Previous chapter"} aria-controls="journey-detail">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M3 12h18m-7-7 7 7-7 7" transform={direction === 1 ? undefined : "rotate(180 12 12)"} />
              </svg>
            </button>
          ))}
        </div>
        <div id="journey-detail" aria-live="polite" aria-atomic="true">
          <article className={styles.detail} key={active.id}>
            <div>
              <div className={styles.meta}>
                {logos[active.id] ? (
                  <Image className={styles.logo} src={"/organizations/" + logos[active.id]} alt=""
                    width={active.id === "midas" ? 36 : 76} height={36} unoptimized />
                ) : <span className={styles.sigma} aria-hidden="true">∑</span>}
                <span>{active.period}</span>
              </div>
              <h3>{active.title}<em>{active.place}</em></h3>
            </div>
            <div className={styles.copy}>
              <p>{active.detail}</p>
              {active.id === "bachelors" && <a href="#thesis">Read about my thesis ↘</a>}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
