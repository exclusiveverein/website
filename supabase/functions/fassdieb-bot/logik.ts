// Denken der Fassdieb-Bots, ohne Datenbank und ohne Deno: wird von index.ts genutzt und lokal in Simulationen geprüft.
// Ein Bot sieht nur, was ein Mensch an seinem Platz auch wüsste: eigene Karten, offene Karten,
// die Karten, die man ihm gezeigt hat, und den öffentlichen Verlauf (wer hat was verdächtigt, wer konnte etwas zeigen).

export type Stufe = "leicht" | "mittel" | "schwer";
export type Eintrag = {
  von: number; typ: "verdacht" | "anklage"; karten: string[];
  zeiger?: number | null; richtig?: boolean | null;
  /** nur bei eigenen Verdächtigungen: die gezeigte Karte */
  gezeigt?: string | null;
};
export type Sicht = {
  platz: number; anzahl: number[]; hand: string[]; offen: string[];
  verlauf: Eintrag[]; raus: number[]; stufe: Stufe;
};
export type Entscheidung =
  | { typ: "anklage"; karten: string[] }
  | { typ: "ziel"; orte: number[] }
  | { typ: "verdacht"; karten: string[] };

export const GRUPPEN: [string, number][] = [["v", 6], ["w", 6], ["o", 9]];
export const ALLE = GRUPPEN.flatMap(([b, n]) => Array.from({ length: n }, (_, i) => `${b}${i}`));

/** Wissen: je Karte und Halter (Plätze, zuletzt die Lösung) 1 = hat sie, 0 = hat sie nicht, null = unklar. */
export type Wissen = { m: Map<string, (0 | 1 | null)[]>; loesung: (string | null)[]; kandidaten: string[][] };

export function wissen(s: Sicht): Wissen {
  const n = s.anzahl.length, L = n, m = new Map<string, (0 | 1 | null)[]>();
  for (const k of ALLE) m.set(k, Array(n + 1).fill(null));
  let geaendert = true;
  const setze = (k: string, h: number, w: 0 | 1) => { const z = m.get(k); if (!z || z[h] !== null) return; z[h] = w; geaendert = true; };
  for (const k of s.offen) for (let h = 0; h <= n; h++) setze(k, h, 0);
  for (const k of ALLE) setze(k, s.platz, s.hand.includes(k) ? 1 : 0);
  const zwang: { h: number; karten: string[] }[] = [];
  const nichtLoesung: string[][] = [];
  for (const e of s.verlauf) {
    if (e.typ === "verdacht") {
      if (e.von === s.platz && e.gezeigt && e.zeiger !== null && e.zeiger !== undefined) setze(e.gezeigt, e.zeiger, 1);
      // Leicht merkt sich nur gezeigte Karten, Mittel lernt nur aus den eigenen Fragen, Schwer aus allen
      if (s.stufe === "leicht" || (s.stufe === "mittel" && e.von !== s.platz)) continue;
      // Wer zwischen Fragendem und Zeigendem sitzt, hat keine der drei Karten
      for (let h = (e.von + 1) % n; h !== e.von; h = (h + 1) % n) {
        if (h === e.zeiger) break;
        for (const k of e.karten) setze(k, h, 0);
      }
      if (e.zeiger !== null && e.zeiger !== undefined && !(e.von === s.platz && e.gezeigt) && e.zeiger !== s.platz) zwang.push({ h: e.zeiger, karten: e.karten });
    } else if (e.typ === "anklage" && e.richtig === false && s.stufe !== "leicht") nichtLoesung.push(e.karten);
  }
  for (let runde = 0; geaendert && runde < 60; runde++) {
    geaendert = false;
    for (const [k, z] of m) {
      // Eine Karte hat genau einen Halter
      if (z.includes(1)) z.forEach((w, h) => { if (w === null) setze(k, h, 0); });
      else { const offen = z.map((w, h) => (w === null ? h : -1)).filter((h) => h >= 0); if (offen.length === 1 && z.filter((w) => w === 0).length === n) setze(k, offen[0], 1); }
    }
    // Die Lösung hat aus jeder Gruppe genau eine Karte
    for (const [b, anz] of GRUPPEN) {
      const ks = Array.from({ length: anz }, (_, i) => `${b}${i}`);
      const ja = ks.filter((k) => m.get(k)![L] === 1);
      if (ja.length) { for (const k of ks) setze(k, L, k === ja[0] ? 1 : 0); continue; }
      const moeglich = ks.filter((k) => m.get(k)![L] !== 0);
      if (moeglich.length === 1) setze(moeglich[0], L, 1);
    }
    if (s.stufe === "leicht") continue;
    for (const c of zwang) {
      if (c.karten.some((k) => m.get(k)![c.h] === 1)) continue;
      const rest = c.karten.filter((k) => m.get(k)![c.h] !== 0);
      if (rest.length === 1) setze(rest[0], c.h, 1);
    }
    for (const t of nichtLoesung) {
      const sicher = t.filter((k) => m.get(k)![L] === 1);
      if (sicher.length === 2) setze(t.find((k) => m.get(k)![L] !== 1)!, L, 0);
    }
    if (s.stufe !== "schwer") continue;
    // Handgröße: wer schon alle Karten sicher hat, hat keine weiteren; wer genau so viele mögliche wie Karten hat, hat alle
    for (let h = 0; h < n; h++) {
      const ja = ALLE.filter((k) => m.get(k)![h] === 1).length, offen = ALLE.filter((k) => m.get(k)![h] === null);
      if (ja === s.anzahl[h]) for (const k of offen) setze(k, h, 0);
      else if (ja + offen.length === s.anzahl[h]) for (const k of offen) setze(k, h, 1);
    }
  }
  const loesung = GRUPPEN.map(([b, anz]) => Array.from({ length: anz }, (_, i) => `${b}${i}`).find((k) => m.get(k)![L] === 1) ?? null);
  const kandidaten = GRUPPEN.map(([b, anz]) => Array.from({ length: anz }, (_, i) => `${b}${i}`).filter((k) => m.get(k)![L] !== 0));
  return { m, loesung, kandidaten };
}

const mischen = <T,>(a: T[], z: () => number) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(z() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const wahl = <T,>(a: T[], z: () => number) => a[Math.floor(z() * a.length)];

/** Karte für eine Gruppe im Verdacht: offene Kandidaten testen, sonst eine eigene Karte als Blocker. */
function karteFuer(s: Sicht, w: Wissen, g: number, z: () => number): string {
  const [b, anz] = GRUPPEN[g];
  const alle = Array.from({ length: anz }, (_, i) => `${b}${i}`);
  const kand = w.kandidaten[g];
  if (s.stufe === "leicht") return z() < 0.25 ? wahl(alle, z) : wahl(kand.length ? kand : alle, z);
  if (s.stufe === "mittel") return wahl(kand.length ? kand : alle, z);
  // schwer: Gruppe gelöst → eigene Karte (zeigt niemand, verrät wenig), sonst unbekannte Kandidaten zuerst
  if (w.loesung[g]) {
    const eigene = alle.filter((k) => s.hand.includes(k));
    return eigene.length ? wahl(eigene, z) : w.loesung[g]!;
  }
  const L = s.anzahl.length;
  const unklar = kand.filter((k) => w.m.get(k)![L] === null);
  return wahl(unklar.length ? unklar : kand, z);
}

/** Orte nach Wunsch sortiert: ungeklärte Orte zuerst. */
export function orteRang(s: Sicht, w: Wissen, z: () => number): number[] {
  const alle = Array.from({ length: 9 }, (_, i) => i);
  const g = 2, kand = w.kandidaten[g].map((k) => Number(k.slice(1)));
  if (s.stufe === "leicht") return [...mischen(kand, z), ...mischen(alle.filter((o) => !kand.includes(o)), z)];
  if (w.loesung[g] && s.stufe === "schwer") {
    // Ort ist klar: eigene Ortskarten als Blocker, dann der Lösungsort
    const eigene = alle.filter((o) => s.hand.includes(`o${o}`));
    const los = Number(w.loesung[g]!.slice(1));
    return [...mischen(eigene, z), los, ...mischen(alle.filter((o) => !eigene.includes(o) && o !== los), z)];
  }
  return [...mischen(kand, z), ...mischen(alle.filter((o) => !kand.includes(o)), z)];
}

export function entscheiden(s: Sicht, schritt: "start" | "raum", ort: number | null, z: () => number = Math.random): Entscheidung {
  const w = wissen(s);
  if (schritt === "start") {
    if (w.loesung.every(Boolean)) return { typ: "anklage", karten: w.loesung as string[] };
    return { typ: "ziel", orte: orteRang(s, w, z) };
  }
  const o = ort ?? 0;
  return { typ: "verdacht", karten: [karteFuer(s, w, 0, z), karteFuer(s, w, 1, z), `o${o}`] };
}

/** Welche Karte zeigt ein Bot? Lieber eine, die der Fragende schon kennt, sonst eine beliebige passende. */
export function zeigeKarte(passend: string[], schonGezeigt: string[], z: () => number = Math.random): string {
  const bekannt = passend.filter((k) => schonGezeigt.includes(k));
  return bekannt.length ? wahl(bekannt, z) : wahl(passend, z);
}
