"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import CityPreview from "./CityPreview";
import styles from "./Navigation.module.css";

const links = [
  ["profile", "Profile"],
  ["journey", "Journey"],
  ["thesis", "Thesis"],
  ["lenses-fyi", "lenses.fyi"],
  ["photography", "Photography"],
  ["contact", "Contact"],
];

export default function Navigation({ children }: { children: ReactNode }) {
  const [active, setActive] = useState("profile");
  const [open, setOpen] = useState<"menu" | "photos" | null>(null);
  const header = useRef<HTMLElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const photos = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("main > section[id], #portfolio, #gear"));
    let frame = 0;
    function update() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const offset = (header.current?.offsetHeight ?? 72) + 70;
        const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
        const section = sections.filter(el => el.getBoundingClientRect().top <= offset).at(-1);
        setActive(bottom ? "contact" : section?.id ?? "profile");
      });
    }
    const breakpoint = matchMedia("(max-width: 980px)");
    const close = () => setOpen(null);
    breakpoint.addEventListener("change", close);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      breakpoint.removeEventListener("change", close);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (!header.current?.contains(event.target as Node)) setOpen(null);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      (open === "menu" ? menu : photos).current?.focus();
      setOpen(null);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const primary = active === "portfolio" || active === "gear" ? "photography" : active;
  return (
    <header className={styles.header} ref={header}>
      <div className={styles.row}>
        <a className={styles.brand} href="#profile" aria-label="Ahmet Efe Serdar, home" onClick={() => setOpen(null)}>
          <Image src="/brand-mark.webp" alt="" width={76} height={43} loading="eager" unoptimized />
          <span>Ahmet Efe <em>Serdar.</em></span>
        </a>
        <button type="button" ref={menu} className={styles.menu} aria-expanded={open === "menu"}
          aria-controls="primary-navigation" onClick={() => setOpen(open ? null : "menu")}>
          {open === "menu" ? "Close" : "Menu"}<i aria-hidden="true" />
        </button>
        <nav id="primary-navigation" aria-label="Primary navigation" className={styles.links} data-open={open === "menu"}>
          {links.map(([id, label]) => (
            <div className={styles.item} key={id}>
              <a href={"#" + id} aria-current={primary === id ? "location" : undefined} onClick={() => setOpen(null)}>
                {label}
              </a>
              {id === "photography" && <>
                <button ref={photos} className={styles.chevron} type="button" aria-label="Photography shortcuts"
                  aria-expanded={open === "photos"} aria-controls="photo-links"
                  onClick={() => setOpen(open === "photos" ? null : "photos")}>
                  <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
                    <path d="m1 1 5 5 5-5" stroke="currentColor" strokeWidth="1.3" fill="none" />
                  </svg>
                </button>
                <div id="photo-links" className={styles.shortcuts} data-open={open === "photos"}>
                  <a href="#portfolio" aria-current={active === "portfolio" ? "location" : undefined} onClick={() => setOpen(null)}>Portfolio</a>
                  <a href="#collections" onClick={() => setOpen(null)}>Collections</a>
                  <a href="#film" onClick={() => setOpen(null)}>Film journal</a>
                  <a href="#map" onClick={() => setOpen(null)}>Photo map</a>
                  <a href="#gear" aria-current={active === "gear" ? "location" : undefined} onClick={() => setOpen(null)}>Gear</a>
                </div>
              </>}
            </div>
          ))}
        </nav>
        <div className={styles.tools} onClickCapture={() => setOpen(null)} onFocus={() => setOpen(null)}>
          <CityPreview />
          {children}
        </div>
      </div>
    </header>
  );
}
