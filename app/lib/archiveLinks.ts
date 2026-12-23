import { useSyncExternalStore } from "react";
import { collections, rolls, photos, type Photo } from "../data/photos";


export const frameKey = (photo: Photo) => photo.src.split("/").pop()!.replace(".webp", "");
export const photoByKey = new Map(photos.map(photo => [frameKey(photo), photo]));
export const shootPath = (shoot: typeof collections[number]) =>
  "collection/" + shoot.id;

function subscribe(update: () => void) {
  window.addEventListener("hashchange", update);
  window.addEventListener("popstate", update);
  window.addEventListener("archivechange", update);
  return () => {
    window.removeEventListener("hashchange", update);
    window.removeEventListener("popstate", update);
    window.removeEventListener("archivechange", update);
  };
}

const read = () => location.hash.slice(1);
const initial = () => "";

export function useArchive() {
  const hash = useSyncExternalStore(subscribe, read, initial);
  const [path, key] = hash.split("/photo/");
  const photo = photoByKey.get(key);
  const journal = path === "film" || path.startsWith("roll/");
  const shoot = journal
    ? rolls.find(r => path === "roll/" + r.id || (path === "film" && photo?.film?.id === r.id))
      ?? (path === "film" && rolls.length === 1 ? rolls[0] : undefined)
    : collections.find(entry => shootPath(entry) === path);
  return { path, photo, journal, shoot };
}

export function go(path: string, replace = false, openedHere = false) {
  const url = "#" + path;
  if (location.hash === url) return;
  window.history[replace ? "replaceState" : "pushState"]({ openedHere }, "", url);
  window.dispatchEvent(new Event("archivechange"));
}
