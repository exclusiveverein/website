"use client";
import { createContext, useContext, useSyncExternalStore } from "react";

/** Auf dem Beamer läuft keine Bewegung (Entscheidung des Vereins): Beamer-Ansichten stecken in <Ruhig>.
 *  Dazu gilt die Systemeinstellung „Bewegung reduzieren“. */
const RuhigKontext = createContext(false);

export function Ruhig({ an = true, children }: { an?: boolean; children: React.ReactNode }) {
  return <RuhigKontext.Provider value={an}><div className={an ? "ruhig contents" : "contents"}>{children}</div></RuhigKontext.Provider>;
}

const abfrage = () => (typeof window === "undefined" ? null : window.matchMedia("(prefers-reduced-motion: reduce)"));
const abonnieren = (f: () => void) => { const m = abfrage(); m?.addEventListener("change", f); return () => m?.removeEventListener("change", f); };

/** true, wenn Animationen laufen dürfen (nicht auf dem Beamer, nicht bei reduzierter Bewegung). */
export function useBewegung(): boolean {
  const ruhig = useContext(RuhigKontext);
  const reduziert = useSyncExternalStore(abonnieren, () => !!abfrage()?.matches, () => true);
  return !ruhig && !reduziert;
}
