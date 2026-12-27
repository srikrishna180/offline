import { useSyncExternalStore } from "react";

/**
 * What you want and what you saw. It stays in this browser, the same way the
 * iPhone app keeps it on the iPhone.
 */
type Mine = { kept: number[]; seen: Record<string, number>; tonight: number | null };
const EMPTY: Mine = { kept: [], seen: {}, tonight: null };
const KEY = "someday";
const WEEK = 6 * 86400_000;

let mine: Mine | null = null;
const listeners = new Set<() => void>();

function read(): Mine {
  if (mine) return mine;
  try { mine = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { mine = EMPTY; }
  return mine!;
}
function write(next: Partial<Mine>) {
  mine = { ...read(), ...next };
  try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch {}
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  const other = (e: StorageEvent) => { if (e.key === KEY) { mine = null; l(); } };
  listeners.add(l);
  window.addEventListener("storage", other);
  return () => { listeners.delete(l); window.removeEventListener("storage", other); };
}

export const useMine = () => useSyncExternalStore(subscribe, read, () => EMPTY);
export const keep = (id: number) => write({ kept: [id, ...read().kept.filter((k) => k !== id)] });
export const unkeep = (id: number) => write({ kept: read().kept.filter((k) => k !== id) });
export const saw = (id: number) => {
  const now = Date.now();
  write({ seen: { ...Object.fromEntries(Object.entries(read().seen).filter(([, t]) => now - t < WEEK)), [id]: now } });
};
export const setTonight = (id: number | null) => write({ tonight: id });
/** Cards you saw this week, or already want, stay out of the pile. */
export const isOld = (id: number) => read().kept.includes(id) || Date.now() - (read().seen[id] ?? 0) < WEEK;

// ---- Your position: only in this page, never saved or sent ----

type Position = { lat: number; lng: number } | "no" | null;
let here: Position = null, asked = false;
const hereListeners = new Set<() => void>();
const setHere = (p: Position) => { here = p; hereListeners.forEach((l) => l()); };
export function askPosition() {
  navigator.geolocation?.getCurrentPosition((p) => setHere({ lat: p.coords.latitude, lng: p.coords.longitude }), () => setHere("no"), { maximumAge: 600_000, timeout: 10_000 });
}
export function usePosition() {
  return useSyncExternalStore(
    (l) => {
      hereListeners.add(l);
      // Already allowed earlier: no need to ask again.
      if (!asked) { asked = true; navigator.permissions?.query({ name: "geolocation" }).then((s) => { if (s.state === "granted") askPosition(); else if (s.state === "denied") setHere("no"); }, () => {}); }
      return () => { hereListeners.delete(l); };
    },
    () => here,
    () => null,
  );
}
export function kilometres(here: Position, place: { lat: number; lng: number } | null) {
  if (!here || here === "no" || !place) return null;
  const r = Math.PI / 180, a = Math.sin(((place.lat - here.lat) * r) / 2) ** 2 + Math.cos(here.lat * r) * Math.cos(place.lat * r) * Math.sin(((place.lng - here.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}
/** "400 m away", "about 3 km away". */
export function away(here: Position, place: { lat: number; lng: number; approx: boolean } | null) {
  const km = kilometres(here, place);
  if (km == null) return null;
  const words = `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString("en")} km away`;
  if (place!.approx) return km < 3 ? "Around here" : `About ${words}`;
  return km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} m away` : words;
}
