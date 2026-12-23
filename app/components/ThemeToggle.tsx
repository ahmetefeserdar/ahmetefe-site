"use client";

import { useSyncExternalStore } from "react";

function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const readDarkTheme = () => document.documentElement.dataset.theme === "dark";
const serverDarkTheme = () => false;

// The blocking script in the layout stamps data-theme before the first paint,
// so this reads the document instead of holding its own copy of the
// theme: no wrong icon on the first frame, and nothing to re-sync on hydration.
export const useDarkTheme = () => useSyncExternalStore(subscribeToTheme, readDarkTheme, serverDarkTheme);

function toggleTheme() {
  const next = readDarkTheme() ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("portfolio-theme", next); } catch {}
}

export default function ThemeToggle() {
  const isDark = useDarkTheme();
  return (
    <button className="theme-toggle" type="button" onClick={toggleTheme} aria-label="Dark mode" aria-pressed={isDark} title={isDark ? "Switch to light mode" : "Switch to dark mode"}>
      <svg className="theme-icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></svg>
      <svg className="theme-icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z" /></svg>
    </button>
  );
}
