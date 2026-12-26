import type { Anwesend } from "./party-kanal";
import { mitspieler } from "./party-kanal";
import { mischen, type MalKategorie } from "./partywoerter";
import type { Stufe } from "./spielhalle/typen";

export type MSpieler = { uid: string; name: string; punkte: number };
export type MStand = {
  host: string; seq: number; jetzt: number;
  phase: "warten" | "waehlen" | "malen" | "aufloesung" | "ende";
  spieler: MSpieler[];
  runde: number; runden: number; dauer: number; kategorien: MalKategorie[]; thema: "silvester" | "klassisch";
  /** Stufe: leicht zeigt Lücken und drei Buchstaben, mittel Lücken und zwei, schwer gar keinen Hinweis (fehlt in alten Ständen: mittel) */
  stufe?: Stufe;
  zug: number; zeichner: string | null; gezeichnet: string[];
  /** Ende der Phase in Uhrzeit der Leitung */
  bis: number | null;
  /** Prüfwert des Worts: nur wer das Wort kennt (oder richtig rät), kommt auf denselben Wert */
  pruef: { salz: string; hash: string } | null;
  hinweis: string | null;
  erraten: { uid: string; punkte: number }[];
  tipps: { name: string; text: string }[];
  wort: string | null;
  gewesen: string[];
};
export type MAktion =
  | { a: "einstellen"; runden?: number; dauer?: number; kategorien?: MalKategorie[]; thema?: MStand["thema"]; stufe?: Stufe }
  | { a: "start" } | { a: "neu" } | { a: "weiter" }
  | { a: "gewaehlt"; salz: string; hash: string; hinweis: string }
  | { a: "hinweis"; text: string }
  | { a: "richtig"; fuer: string }
  | { a: "tipp"; text: string }
  | { a: "wort"; wort: string }
  | { a: "aufgeben" };

/** Ein Strich auf der Tafel: Punkte als x,y,x,y … auf 1000 × 750. */
export type Strich = { id: string; f: number; b: number; p: number[] };
export type MExtra =
  | { x: "teil"; z: number; id: string; f: number; b: number; p: number[] }
  | { x: "zurueck"; z: number; id: string }
  | { x: "leeren"; z: number }
  | { x: "bild"; z: number; s: Strich[]; erst: boolean };

export const FARBEN = ["#ffffff", "#e30009", "#ffd23f", "#4da3ff", "#3ddc84", "#ff8ad8", "#000000"] as const;
export const BREITEN = [5, 12, 28] as const;
export const WAEHLEN_MS = 25000, AUFLOESUNG_MS = 7000;

export const anfang = (): Omit<MStand, "host" | "seq" | "jetzt"> => ({
  phase: "warten", spieler: [], runde: 0, runden: 2, dauer: 80, kategorien: ["silvester", "allgemein", "tiere"], thema: "klassisch", stufe: "mittel",
  zug: 0, zeichner: null, gezeichnet: [], bis: null, pruef: null, hinweis: null, erraten: [], tipps: [], wort: null, gewesen: [],
});

/** Für den Vergleich: klein, ohne Umlaute, nur Buchstaben und Ziffern. */
export const normal = (w: string) => w.toLowerCase().normalize("NFKC")
  .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[éè]/g, "e")
  .replace(/[^a-z0-9]/g, "");
export async function pruefwert(salz: string, wort: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salz}|${normal(wort)}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** „Wunderkerze“ → „_ _ _ _ _ _ _ _ _ _ _“, aufgedeckte Stellen bleiben stehen. */
export const luecken = (wort: string, offen: number[] = []) => [...wort].map((c, i) => (/[\p{L}\p{N}]/u.test(c) ? (offen.includes(i) ? c : "_") : c)).join(" ");

const leer = (s: MStand): MStand => ({ ...s, pruef: null, hinweis: null, erraten: [], tipps: [], wort: null });

/** Nächste Person an der Tafel. Wer weg ist, wird übersprungen; sind alle durch, beginnt die nächste Runde. */
function naechster(s: MStand, jetzt: number, da: string[]): MStand {
  const gezeichnet = s.zeichner ? [...new Set([...s.gezeichnet, s.zeichner])] : s.gezeichnet;
  const kandidaten = (g: string[]) => s.spieler.filter((p) => da.includes(p.uid) && !g.includes(p.uid));
  if (!s.spieler.some((p) => da.includes(p.uid))) return { ...leer(s), phase: "warten", zeichner: null, bis: null };
  let k = kandidaten(gezeichnet), runde = s.runde, g = gezeichnet;
  if (!k.length) {
    if (runde >= s.runden) return { ...leer(s), phase: "ende", zeichner: null, bis: null, gezeichnet };
    runde += 1; g = []; k = kandidaten(g);
  }
  return { ...leer(s), phase: "waehlen", runde, gezeichnet: g, zeichner: k[0].uid, zug: s.zug + 1, bis: jetzt + WAEHLEN_MS };
}

const aufloesen = (s: MStand, jetzt: number): MStand => ({ ...s, phase: "aufloesung", bis: jetzt + AUFLOESUNG_MS });

/** Aktion auswerten (nur bei der Leitung). null = nichts ändert sich. */
export function mAktion(s: MStand, a: MAktion, von: string, name: string, jetzt: number, da: string[]): MStand | null {
  const leitung = von === s.host, zeichnet = von === s.zeichner;
  switch (a.a) {
    case "einstellen":
      if (!leitung || s.phase !== "warten") return null;
      return {
        ...s,
        runden: a.runden ? Math.min(5, Math.max(1, a.runden)) : s.runden,
        dauer: a.dauer ? Math.min(180, Math.max(30, a.dauer)) : s.dauer,
        kategorien: a.kategorien?.length ? a.kategorien : s.kategorien,
        thema: a.thema ?? s.thema,
        stufe: a.stufe ?? s.stufe ?? "mittel",
      };
    case "start": {
      if (!leitung || (s.phase !== "warten" && s.phase !== "ende")) return null;
      const dabei = s.spieler.filter((p) => da.includes(p.uid));
      if (!dabei.length) return null;
      const spieler = mischen(dabei).map((p) => ({ ...p, punkte: 0 }));
      return naechster({ ...s, spieler, runde: 1, gezeichnet: [], zeichner: null }, jetzt, da);
    }
    case "neu":
      if (!leitung) return null;
      return { ...leer(s), phase: "warten", runde: 0, zeichner: null, gezeichnet: [], bis: null, spieler: s.spieler.map((p) => ({ ...p, punkte: 0 })) };
    case "weiter":
      if (!leitung || s.phase === "warten" || s.phase === "ende") return null;
      return s.phase === "malen" ? aufloesen(s, jetzt) : naechster(s, jetzt, da);
    case "gewaehlt":
      if (!zeichnet || s.phase !== "waehlen") return null;
      return { ...s, phase: "malen", pruef: { salz: a.salz, hash: a.hash }, hinweis: a.hinweis, bis: jetzt + s.dauer * 1000 };
    case "hinweis":
      if (!zeichnet || s.phase !== "malen") return null;
      return { ...s, hinweis: a.text.slice(0, 120) };
    case "tipp": {
      if (s.phase !== "malen" || zeichnet || s.erraten.some((e) => e.uid === von)) return null;
      const text = a.text.trim().slice(0, 40);
      return text ? { ...s, tipps: [...s.tipps, { name, text }].slice(-12) } : null;
    }
    case "richtig": {
      if (s.phase !== "malen" || a.fuer === s.zeichner || s.erraten.some((e) => e.uid === a.fuer)) return null;
      if (!(von === a.fuer || zeichnet || leitung) || !s.spieler.some((p) => p.uid === a.fuer)) return null;
      const anteil = Math.max(0, Math.min(1, ((s.bis ?? jetzt) - jetzt) / (s.dauer * 1000)));
      // 100 für sofort, 50 kurz vor Schluss; auf den Punkt genau, damit wer schneller rät auch mehr bekommt
      const punkte = 50 + Math.round(anteil * 50);
      const erraten = [...s.erraten, { uid: a.fuer, punkte }];
      const spieler = s.spieler.map((p) => (p.uid === a.fuer ? { ...p, punkte: p.punkte + punkte } : p.uid === s.zeichner ? { ...p, punkte: p.punkte + 25 } : p));
      const neu = { ...s, erraten, spieler };
      const offen = s.spieler.filter((p) => da.includes(p.uid) && p.uid !== s.zeichner && !erraten.some((e) => e.uid === p.uid));
      return offen.length ? neu : aufloesen(neu, jetzt);
    }
    case "wort":
      if (!zeichnet || s.phase !== "aufloesung" || s.wort) return null;
      return { ...s, wort: a.wort.slice(0, 60), gewesen: [...s.gewesen, a.wort].slice(-150) };
    case "aufgeben":
      if (!(zeichnet || leitung) || (s.phase !== "malen" && s.phase !== "waehlen")) return null;
      return s.phase === "malen" ? aufloesen(s, jetzt) : naechster(s, jetzt, da);
  }
}

/** Takt der Leitung: Leute nachtragen, Zeit ablaufen lassen, Weggegangene überspringen. */
export function mTakt(s: MStand, jetzt: number, anwesend: Anwesend[]): MStand | null {
  const leute = mitspieler(anwesend), da = leute.map((p) => p.uid);
  let n = s, geaendert = false;
  const fehlen = leute.filter((p) => !s.spieler.some((x) => x.uid === p.uid));
  if (fehlen.length) { n = { ...n, spieler: [...n.spieler, ...fehlen.map((p) => ({ uid: p.uid, name: p.name, punkte: 0 }))] }; geaendert = true; }
  const umbenannt = n.spieler.some((p) => { const l = leute.find((x) => x.uid === p.uid); return l && l.name !== p.name; });
  if (umbenannt) { n = { ...n, spieler: n.spieler.map((p) => ({ ...p, name: leute.find((x) => x.uid === p.uid)?.name ?? p.name })) }; geaendert = true; }
  if (n.phase === "warten" && n.spieler.some((p) => !da.includes(p.uid))) { n = { ...n, spieler: n.spieler.filter((p) => da.includes(p.uid)) }; geaendert = true; }
  const weg = !!n.zeichner && !da.includes(n.zeichner);
  if (n.phase === "waehlen" && (weg || (n.bis && jetzt > n.bis))) return naechster(n, jetzt, da);
  if (n.phase === "malen" && (weg || (n.bis && jetzt > n.bis))) return aufloesen(n, jetzt);
  if (n.phase === "aufloesung" && n.bis && jetzt > n.bis) return naechster(n, jetzt, da);
  return geaendert ? n : null;
}

/** Wie viele Buchstaben bei noch `anteil` (1 → 0) verbleibender Zeit aufgedeckt sind. Nie das ganze Wort. */
export function aufgedeckt(stufe: Stufe, anteil: number, buchstaben: number) {
  const n = stufe === "leicht" ? (anteil < 0.25 ? 3 : anteil < 0.5 ? 2 : anteil < 0.75 ? 1 : 0)
    : stufe === "mittel" ? (anteil < 0.25 && buchstaben >= 5 ? 2 : anteil < 0.5 && buchstaben >= 3 ? 1 : 0) : 0;
  return Math.max(0, Math.min(n, buchstaben - 2));
}
