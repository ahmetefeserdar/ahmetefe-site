"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import CityPreview from "./CityPreview";
import styles from "./Navigation.module.css";

// Every entry is a section of the homepage, except those with a page of their own.
// Those come last, behind a divider.
const pages = ["minolta-xd"];
const links = [
  ["profile", "Profile"],
  ["journey", "Journey"],
  ["thesis", "Thesis"],
  ["lenses-fyi", "lenses.fyi"],
  ["photography", "Photography"],
  ["contact", "Contact"],
  ["minolta-xd", "Minolta XD"],
];

/** The Minolta XD from the front: its outline, the edge of the leather, and the 50mm lens. */
function CameraIcon() {
  return (
    <svg className={styles.camera} viewBox="0 0 30 20" aria-hidden="true">
      <path d="M10 17.5H2.6a1.1 1.1 0 0 1-1.1-1.1V7.1A1.1 1.1 0 0 1 2.6 6h.9V4.6h5.7V6h1.6l1.7-3.6q.2-.4.7-.4h3.6q.5 0 .7.4L19.2 6h2.7V3.4h3.8V6h1.7a1.1 1.1 0 0 1 1.1 1.1v9.3a1.1 1.1 0 0 1-1.1 1.1H20" />
      <path d="M1.5 9h7.9M20.6 9h7.9" />
      <circle cx="15" cy="12.6" r="6" />
    </svg>
  );
}

export default function Navigation({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const page = pages.find(id => pathname.startsWith("/" + id));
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

  const primary = page ?? (active === "portfolio" || active === "gear" ? "photography" : active);
  const place = (id: string) => primary === id ? (page ? "page" : "location") : undefined;
  const go = (id: string, props: ComponentProps<"a">) => page || pages.includes(id)
    ? <Link {...props} href={pages.includes(id) ? "/" + id : "/#" + id} onClick={() => setOpen(null)} />
    : <a {...props} href={"#" + id} onClick={() => setOpen(null)} />;
  return (
    <header className={styles.header} ref={header}>
      <div className={styles.row}>
        {go("profile", { className: styles.brand, "aria-label": "Ahmet Efe Serdar, home", children: <>
          <Image src="/brand-mark.webp" alt="" width={76} height={43} loading="eager" unoptimized />
          <span>Ahmet Efe <em>Serdar.</em></span>
        </> })}
        <button type="button" ref={menu} className={styles.menu} aria-expanded={open === "menu"}
          aria-controls="primary-navigation" onClick={() => setOpen(open ? null : "menu")}>
          {open === "menu" ? "Close" : "Menu"}<i aria-hidden="true" />
        </button>
        <nav id="primary-navigation" aria-label="Primary navigation" className={styles.links} data-open={open === "menu"}>
          {links.map(([id, label]) => (
            <div className={styles.item} key={id} data-page={pages.includes(id) || undefined}>
              {go(id, { "aria-current": place(id), children: pages.includes(id) ? <><CameraIcon />{label}</> : label })}
              {id === "photography" && <>
                <button ref={photos} className={styles.chevron} type="button" aria-label="Photography shortcuts"
                  aria-expanded={open === "photos"} aria-controls="photo-links"
                  onClick={() => setOpen(open === "photos" ? null : "photos")}>
                  <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
                    <path d="m1 1 5 5 5-5" stroke="currentColor" strokeWidth="1.3" fill="none" />
                  </svg>
                </button>
                <div id="photo-links" className={styles.shortcuts} data-open={open === "photos"}>
                  {go("portfolio", { "aria-current": !page && active === "portfolio" ? "location" : undefined, children: "Portfolio" })}
                  {go("collections", { children: "Collections" })}
                  {go("film", { children: "Film journal" })}
                  {go("map", { children: "Photo map" })}
                  {go("gear", { "aria-current": !page && active === "gear" ? "location" : undefined, children: "Gear" })}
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
