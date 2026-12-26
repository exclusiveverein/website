import { jeStufe, type Stufe } from "./spielhalle/typen";

/* Minispiele der Kneipentour. Jedes Gerät spielt selbst; was alle gleich sehen sollen (Zielzeit, Reihenfolge, Aufgaben),
   kommt aus derselben Saat. Gemeldet wird nur das Ergebnis. */

export type MiniId = "anstich" | "zapfen" | "trommeln" | "stoppuhr" | "memory" | "deckel" | "becher" | "farbsturz";
export type MiniDef = {
  id: MiniId; name: string; anleitung: string;
  /** Spielzeit in Sekunden (danach meldet das Gerät von selbst) */
  dauer: number;
  besser: "hoch" | "niedrig";
  /** gültiger Bereich für gemeldete Werte */
  grenzen: [number, number];
  /** Wert zum Anzeigen */
  zeigen: (w: number) => string;
};

/** Dezimalzahl mit Komma, wie man sie im Deutschen schreibt */
export const komma = (x: number, stellen: number) => x.toFixed(stellen).replace(".", ",");

export const MINISPIELE: MiniDef[] = [
  { id: "anstich", name: "Fass-Anstich", anleitung: "Warte, bis „Jetzt!“ erscheint, dann so schnell wie möglich tippen. Wer zu früh tippt, bekommt zwei Sekunden Strafe.", dauer: 9, besser: "niedrig", grenzen: [80, 9000], zeigen: (w) => `${Math.round(w)} ms` },
  { id: "zapfen", name: "Zapfmeister", anleitung: "Halt den Zapfhahn gedrückt und lass genau am Eichstrich los. Ein Versuch.", dauer: 12, besser: "niedrig", grenzen: [0, 100], zeigen: (w) => `${komma(w, 1)} daneben` },
  { id: "trommeln", name: "Tischtrommeln", anleitung: "Tipp so oft du kannst, sechs Sekunden lang.", dauer: 6, besser: "hoch", grenzen: [0, 150], zeigen: (w) => `${w}×` },
  { id: "stoppuhr", name: "Blind gestoppt", anleitung: "Die Uhr verschwindet nach anderthalb Sekunden. Stopp genau bei der Zielzeit.", dauer: 14, besser: "niedrig", grenzen: [0, 14000], zeigen: (w) => `${komma(w / 1000, 2)} s daneben` },
  { id: "memory", name: "Bierdeckel-Memory", anleitung: "Merk dir, welche Deckel aufleuchten, und tipp sie in derselben Reihenfolge nach. Jede Runde kommt einer dazu.", dauer: 60, besser: "hoch", grenzen: [0, 40], zeigen: (w) => `${w} Deckel` },
  { id: "deckel", name: "Deckel zählen", anleitung: "Rechne so viele Aufgaben wie möglich in 20 Sekunden. Falsch kostet einen Punkt.", dauer: 20, besser: "hoch", grenzen: [-50, 100], zeigen: (w) => `${w} Punkte` },
  { id: "becher", name: "Becherspiel", anleitung: "Unter einem Becher liegt der Kronkorken. Folg den Bechern und tipp den richtigen an. Drei Durchgänge.", dauer: 40, besser: "hoch", grenzen: [0, 3000], zeigen: (w) => `${Math.floor(w / 1000)} von 3 in ${komma(((999 - (w % 1000)) * 30) / 1000, 1)} s` },
  { id: "farbsturz", name: "Farbsturz", anleitung: "Tipp die Farbe, in der das Wort geschrieben ist, nicht das Wort selbst. 20 Sekunden.", dauer: 20, besser: "hoch", grenzen: [-50, 100], zeigen: (w) => `${w} Punkte` },
];
export const miniDef = (id: MiniId) => MINISPIELE.find((m) => m.id === id)!;

/** Fester Zufall aus einer Saat (gleich auf allen Geräten). */
export function saatZufall(saat: number) {
  let x = (saat >>> 0) || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}

const zwischen = (z: () => number, a: number, b: number) => a + z() * (b - a);

/** Ergebnis eines Bots, gewürfelt nach Stärke. */
export function botWert(id: MiniId, st: Stufe, z: () => number): number {
  switch (id) {
    case "anstich": return z() < jeStufe(st, 0.12, 0.05, 0.02) ? 2000 + zwischen(z, 200, 400) : jeStufe(st, zwischen(z, 380, 650), zwischen(z, 280, 430), zwischen(z, 220, 320));
    case "zapfen": return Math.round(jeStufe(st, zwischen(z, 2, 14), zwischen(z, 0.8, 7), zwischen(z, 0.2, 3.5)) * 10) / 10;
    case "trommeln": return Math.round(jeStufe(st, zwischen(z, 25, 38), zwischen(z, 34, 48), zwischen(z, 44, 58)));
    case "stoppuhr": return Math.round(jeStufe(st, zwischen(z, 200, 1400), zwischen(z, 80, 700), zwischen(z, 20, 300)));
    case "memory": return Math.round(jeStufe(st, zwischen(z, 3, 6), zwischen(z, 5, 9), zwischen(z, 7, 12)));
    case "deckel": return Math.round(jeStufe(st, zwischen(z, 2, 7), zwischen(z, 5, 11), zwischen(z, 9, 15)));
    case "becher": { const r = Math.min(3, Math.floor(jeStufe(st, zwischen(z, 0, 2.6), zwischen(z, 0.8, 3.4), zwischen(z, 1.6, 4)))); return r * 1000 + Math.round(zwischen(z, 100, 700)); }
    case "farbsturz": return Math.round(jeStufe(st, zwischen(z, 3, 9), zwischen(z, 7, 14), zwischen(z, 11, 19)));
  }
}
