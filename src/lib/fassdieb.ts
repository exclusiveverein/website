import { mitspieler, type Anwesend } from "./party-kanal";
import type { Stufe } from "./spielhalle/typen";

/*
 * Bierdieb (Id fassdieb): Wer hat heimlich das letzte Bier getrunken, womit hat er es aufgemacht und wo?
 * Geheim ist alles in der Datenbank (privat.fd_runde): Lösung, Karten auf der Hand, welche Karte wem gezeigt wurde.
 * Die Leitung hält nur, was alle sehen dürfen: Figuren auf der Karte, Würfel, Schritt im Zug und den Stand aus fd_status.
 * Karten heißen v0–v5 (Verdächtige, Spitznamen aus der Datenbank), w0–w5 (womit) und o0–o8 (Orte).
 */

/** Womit das letzte Bier aufgemacht wurde. */
export const WAFFEN = [
  { name: "Feuerzeug", mit: "mit dem Feuerzeug" },
  { name: "Flaschenöffner", mit: "mit dem Flaschenöffner" },
  { name: "Löffel", mit: "mit einem Löffel" },
  { name: "Tischkante", mit: "an der Tischkante" },
  { name: "Zähne", mit: "mit den Zähnen" },
  { name: "Grillzange", mit: "mit der Grillzange" },
] as const;
export const ORTE = [
  { name: "Seeufer", wo: "am Seeufer" },
  { name: "Lagerfeuer", wo: "am Lagerfeuer" },
  { name: "Keller", wo: "im Keller" },
  { name: "Festwiese", wo: "auf der Festwiese" },
  { name: "Grillplatz", wo: "am Grillplatz" },
  { name: "Parkplatz", wo: "auf dem Parkplatz" },
  { name: "Kiosk", wo: "am Kiosk" },
  { name: "Sanitärhaus", wo: "im Sanitärhaus" },
  { name: "Hütte", wo: "in der Hütte" },
] as const;
export const VERDAECHTIGE = 6;
export const KARTEN = [...Array.from({ length: VERDAECHTIGE }, (_, i) => `v${i}`), ...WAFFEN.map((_, i) => `w${i}`), ...ORTE.map((_, i) => `o${i}`)];

/* ---------- Dorfkarte ---------- */

/** Knoten 0–8 sind die Orte (wie ORTE), 9 ist der Dorfplatz in der Mitte (Start, kein Ort zum Verdächtigen). */
export const DORFPLATZ = 9;
/** Lage der Knoten auf einer Fläche 100 × 64. */
export const KNOTEN: [number, number][] = [
  [11, 10], [50, 8], [89, 10], // Seeufer, Lagerfeuer, Keller
  [11, 32], [89, 32], // Festwiese, Grillplatz
  [11, 55], [37, 57], [63, 57], [89, 55], // Parkplatz, Kiosk, Sanitärhaus, Hütte
  [50, 32], // Dorfplatz
];

/** Wege zwischen zwei Knoten mit Zahl der Felder dazwischen. */
export const WEGE: [number, number, number][] = [
  [0, 1, 2], [1, 2, 2], [0, 3, 1], [2, 4, 1],
  [3, 5, 1], [4, 8, 1], [5, 6, 1], [6, 7, 1], [7, 8, 1],
  [DORFPLATZ, 1, 1], [DORFPLATZ, 3, 2], [DORFPLATZ, 4, 2], [DORFPLATZ, 6, 1], [DORFPLATZ, 7, 1],
];
/** Abkürzungen: statt zu würfeln direkt in den anderen Ort. */
export const ABKUERZUNGEN: [number, number][] = [[0, 8], [2, 5]];
export const abkuerzung = (ort: number) => { const a = ABKUERZUNGEN.find((x) => x.includes(ort)); return a ? (a[0] === ort ? a[1] : a[0]) : null; };

/** Lage einer Figur: auf einem Knoten oder auf Feld f (1 … Länge) des Weges w, gezählt vom ersten Knoten aus. */
export type Pos = { k: number } | { w: number; f: number };
export const posText = (p: Pos) => ("k" in p ? `k${p.k}` : `w${p.w}.${p.f}`);
const ausText = (t: string): Pos => (t[0] === "k" ? { k: Number(t.slice(1)) } : { w: Number(t.slice(1).split(".")[0]), f: Number(t.split(".")[1]) });
export const istOrt = (p: Pos) => "k" in p && p.k < ORTE.length;
export const ortVon = (p: Pos) => ("k" in p && p.k < ORTE.length ? p.k : null);

function nachbarn(t: string): string[] {
  const p = ausText(t);
  if ("k" in p) return WEGE.flatMap(([a, b, l], w) => (a === p.k ? [`w${w}.1`] : b === p.k ? [`w${w}.${l}`] : []));
  const [a, b, l] = WEGE[p.w];
  return [p.f === 1 ? `k${a}` : `w${p.w}.${p.f - 1}`, p.f === l ? `k${b}` : `w${p.w}.${p.f + 1}`];
}

/** Abstände ab einer Lage; Orte beenden den Weg (außer dem Start), der Dorfplatz nicht. */
export function abstaende(von: Pos): Map<string, number> {
  const start = posText(von), d = new Map<string, number>([[start, 0]]), schlange = [start];
  while (schlange.length) {
    const t = schlange.shift()!, p = ausText(t);
    if (t !== start && "k" in p && p.k < ORTE.length) continue;
    for (const n of nachbarn(t)) if (!d.has(n)) { d.set(n, d.get(t)! + 1); schlange.push(n); }
  }
  return d;
}

/** Ziele für einen Wurf: alle Felder bis zur Augenzahl, Orte nur, wenn es nicht der Ort ist, in dem der Zug begann. */
export function ziele(von: Pos, wurf: number, startOrt: number | null): Pos[] {
  return [...abstaende(von)].filter(([t, n]) => n >= 1 && n <= wurf && t !== `k${startOrt}`).map(([t]) => ausText(t));
}

/** Bester Zug in Richtung eines Orts: das erreichbare Ziel, das am nächsten dran ist. */
export function richtung(von: Pos, wurf: number, ziel: number, startOrt: number | null): Pos | null {
  const moeglich = ziele(von, wurf, startOrt);
  if (!moeglich.length) return null;
  const rest = (p: Pos) => abstaende(p).get(`k${ziel}`) ?? 999;
  return moeglich.reduce((a, b) => (rest(b) < rest(a) ? b : a));
}

/* ---------- Stand ---------- */

export type Eintrag = { zug: number; von: number; typ: "verdacht" | "anklage"; karten: string[]; zeiger?: number | null; richtig?: boolean | null };
/** Was fd_status liefert: alles, was alle sehen dürfen. */
export type FStatus = {
  runde: number; dran: number; zug: number; raus: number[]; ende: boolean; sieger: number | null;
  verdaechtige: string[]; offen: string[]; anzahl: number[];
  warte: { von: number; zeiger: number; seit: number } | null;
  verlauf: Eintrag[]; loesung: string[] | null;
  /** Erst am Ende: wer welche Karten hatte. */
  haende?: string[][] | null;
};
export type FPlatz = { id: string; name: string; bot: boolean; pos: Pos };
export type Modus = "karte" | "schnell";
export type FStand = {
  host: string; seq: number; jetzt: number;
  phase: "warten" | "spiel" | "ende";
  modus: Modus; bots: number; botStufe: Stufe;
  spieler: { uid: string; name: string }[];
  plaetze: FPlatz[];
  db: FStatus | null;
  schritt: "wuerfeln" | "ziehen" | "verdacht" | "fertig";
  wurf: number | null;
  /** Ort, in dem der Zug begann (dort darf man in diesem Zug nicht wieder verdächtigen) */
  startOrt: number | null;
  /** Leitung soll fd_weiter für diesen Zug rufen */
  weiter: number | null;
  zugSeit: number; botBis: number;
  /** Spielrunde (einmal reihum) und zu welcher Runde jeder Zug gehört; zählt die Leitung beim Abgleich mit. */
  spielrunde?: number;
  zugRunde?: Record<number, number>;
  log: string[];
};
export type FAktion =
  | { a: "einstellen"; modus?: Modus; bots?: number; botStufe?: Stufe }
  | { a: "start"; plaetze: { id: string; name: string; bot: boolean }[]; status: FStatus }
  | { a: "sync"; status: FStatus }
  | { a: "wuerfeln" }
  | { a: "abkuerzung" }
  | { a: "ziehen"; ziel: Pos }
  | { a: "zugEnde" }
  | { a: "ueberspringen" }
  | { a: "neu" };

export const MIN_PLAETZE = 3, MAX_PLAETZE = 6, ABWESEND_MS = 90000;
export const istBot = (id: string) => id.startsWith("bot-");

export const anfang = (): Omit<FStand, "host" | "seq" | "jetzt"> => ({
  phase: "warten", modus: "karte", bots: 2, botStufe: "mittel", spieler: [], plaetze: [], db: null,
  schritt: "wuerfeln", wurf: null, startOrt: null, weiter: null, zugSeit: 0, botBis: 0, spielrunde: 1, zugRunde: {}, log: [],
});

/** Name einer Karte; Verdächtige kommen aus dem Stand der Datenbank. */
export function kartenName(k: string, verdaechtige: string[]) {
  const i = Number(k.slice(1));
  return k[0] === "v" ? verdaechtige[i] ?? "?" : k[0] === "w" ? WAFFEN[i]?.name ?? "?" : ORTE[i]?.name ?? "?";
}
/** „Kai hat das letzte Bier am Grillplatz mit dem Feuerzeug aufgemacht“ */
export function tatSatz(karten: string[], verdaechtige: string[]) {
  const [v, w, o] = karten;
  return `${kartenName(v, verdaechtige)} hat das letzte Bier ${ORTE[Number(o.slice(1))]?.wo ?? ""} ${WAFFEN[Number(w.slice(1))]?.mit ?? ""} aufgemacht`;
}
const notiz = (s: FStand, t: string): FStand => ({ ...s, log: [...s.log, t].slice(-30) });
const pruefeKarten = (k: unknown): k is string[] =>
  Array.isArray(k) && k.length === 3 && /^v[0-5]$/.test(String(k[0])) && /^w[0-5]$/.test(String(k[1])) && /^o[0-8]$/.test(String(k[2]));
export const gueltigeKarten = pruefeKarten;

/** Neuer Zug (aus der Datenbank): Würfeln bzw. Ort wählen, Ort des Zugbeginns merken. */
function zugBeginn(s: FStand, jetzt: number): FStand {
  const p = s.db ? s.plaetze[s.db.dran] : null;
  return { ...s, schritt: s.modus === "karte" ? "wuerfeln" : "ziehen", wurf: null, startOrt: p ? ortVon(p.pos) : null, weiter: null, zugSeit: jetzt };
}

/** Stand aus der Datenbank übernehmen und Ereignisse ins Protokoll schreiben. */
/** Wer bei einem Verdacht reihum gepasst hat: alle Plätze zwischen Fragendem und Zeigendem (zeigt niemand, alle anderen). */
export function gepasst(e: Eintrag, anzahl: number): number[] {
  const r: number[] = [];
  for (let h = (e.von + 1) % anzahl; h !== e.von && h !== e.zeiger; h = (h + 1) % anzahl) r.push(h);
  return r;
}

function uebernehmen(s: FStand, st: FStatus, jetzt: number): FStand {
  const alt = s.db;
  if (alt && st.runde !== alt.runde) return s;
  let n: FStand = { ...s, db: st };
  // Spielrunden zählen: Beginnt der nächste Zug wieder vorn am Tisch, ist eine Runde um.
  if (!alt) n = { ...n, spielrunde: 1, zugRunde: { [st.zug]: 1 } };
  else if (st.zug !== alt.zug) {
    const runde = (s.spielrunde ?? 1) + (st.dran <= alt.dran ? 1 : 0);
    n = { ...n, spielrunde: runde, zugRunde: { ...(s.zugRunde ?? {}), [st.zug]: runde } };
  }
  const name = (i: number | null | undefined) => (i === null || i === undefined ? "niemand" : s.plaetze[i]?.name ?? "?");
  for (const e of st.verlauf.slice(alt?.verlauf.length ?? 0)) {
    if (e.typ === "verdacht") {
      const pass = gepasst(e, st.anzahl.length).map(name);
      const passText = pass.length ? `${pass.join(", ")} ${pass.length > 1 ? "passen" : "passt"}. ` : "";
      n = notiz(n, `${name(e.von)}: „${tatSatz(e.karten, st.verdaechtige)}?“ ${e.zeiger === null || e.zeiger === undefined ? "Niemand kann etwas zeigen." : `${passText}${name(e.zeiger)} zeigt eine Karte.`}`);
    } else n = notiz(n, `${name(e.von)} klagt an: ${tatSatz(e.karten, st.verdaechtige)}. ${e.richtig ? "Richtig!" : "Falsch, raus aus dem Rennen."}`);
  }
  if (st.ende) return { ...n, phase: "ende", weiter: null };
  if (!alt || st.zug !== alt.zug) return zugBeginn(n, jetzt);
  const jetztZug = st.verlauf.filter((e) => e.zug === st.zug);
  // Falsche Anklage: Zug ist vorbei
  if (jetztZug.some((e) => e.typ === "anklage" && !e.richtig)) return { ...n, schritt: "fertig", weiter: st.zug };
  if (jetztZug.some((e) => e.typ === "verdacht") && n.schritt !== "fertig") return { ...n, schritt: "fertig" };
  return n;
}

/** Darf `von` gerade für den Platz am Zug handeln? Menschen selbst, Bots über die Leitung. */
function darfZiehen(s: FStand, von: string) {
  if (s.phase !== "spiel" || !s.db || s.db.ende) return false;
  const p = s.plaetze[s.db.dran];
  return !!p && (p.id === von || (p.bot && von === s.host));
}

export function fAktion(s: FStand, a: FAktion, von: string, jetzt: number, da: string[], z: () => number = Math.random): FStand | null {
  if (!a || typeof a !== "object" || typeof von !== "string") return null;
  const leitung = von === s.host;
  const n0 = { ...s, jetzt };
  switch (a.a) {
    case "einstellen":
      if (!leitung || s.phase !== "warten") return null;
      return {
        ...n0,
        modus: a.modus === "karte" || a.modus === "schnell" ? a.modus : s.modus,
        bots: typeof a.bots === "number" && Number.isFinite(a.bots) ? Math.min(MAX_PLAETZE - 1, Math.max(0, Math.round(a.bots))) : s.bots,
        botStufe: a.botStufe === "leicht" || a.botStufe === "mittel" || a.botStufe === "schwer" ? a.botStufe : s.botStufe,
      };
    case "start": {
      if (!leitung || (s.phase !== "warten" && s.phase !== "ende")) return null;
      const pl = Array.isArray(a.plaetze) ? a.plaetze : [];
      if (pl.length < MIN_PLAETZE || pl.length > MAX_PLAETZE || !a.status || a.status.dran !== 0) return null;
      if (pl.some((p) => typeof p?.id !== "string" || typeof p?.name !== "string")) return null;
      const plaetze = pl.map((p): FPlatz => ({ id: p.id, name: p.name.slice(0, 40), bot: istBot(p.id), pos: { k: DORFPLATZ } }));
      const st: FStand = { ...n0, phase: "spiel", plaetze, db: null, log: [], weiter: null, botBis: jetzt + 1500 };
      return notiz(uebernehmen(st, a.status, jetzt), `Das letzte Bier ist weg! ${plaetze[0].name} fängt an.`);
    }
    case "sync":
      if (!leitung || s.phase === "warten" || !a.status) return null;
      if (s.db && a.status.runde === s.db.runde && JSON.stringify(a.status) === JSON.stringify(s.db)) return null;
      return uebernehmen(n0, a.status, jetzt);
    case "wuerfeln": {
      if (!darfZiehen(s, von) || s.modus !== "karte" || s.schritt !== "wuerfeln") return null;
      const wurf = 1 + Math.floor(z() * 6);
      return notiz({ ...n0, wurf, schritt: "ziehen" }, `${s.plaetze[s.db!.dran].name} würfelt ${wurf}.`);
    }
    case "abkuerzung": {
      if (!darfZiehen(s, von) || s.modus !== "karte" || s.schritt !== "wuerfeln") return null;
      const i = s.db!.dran, ort = ortVon(s.plaetze[i].pos), ziel = ort === null ? null : abkuerzung(ort);
      if (ziel === null) return null;
      const plaetze = s.plaetze.map((p, k) => (k === i ? { ...p, pos: { k: ziel } } : p));
      return notiz({ ...n0, plaetze, schritt: "verdacht", wurf: null }, `${s.plaetze[i].name} nimmt die Abkürzung: ${ORTE[ziel].name}.`);
    }
    case "ziehen": {
      if (!darfZiehen(s, von) || s.schritt !== "ziehen" || !a.ziel || typeof a.ziel !== "object") return null;
      const i = s.db!.dran, ich = s.plaetze[i];
      let ziel: Pos | null = null;
      if (s.modus === "schnell") {
        const k = (a.ziel as { k?: unknown }).k;
        if (typeof k === "number" && Number.isInteger(k) && k >= 0 && k < ORTE.length && k !== ortVon(ich.pos)) ziel = { k };
      } else if (s.wurf) {
        const t = posText(a.ziel as Pos);
        ziel = ziele(ich.pos, s.wurf, s.startOrt).find((p) => posText(p) === t) ?? null;
      }
      if (!ziel) return null;
      const plaetze = s.plaetze.map((p, k) => (k === i ? { ...p, pos: ziel! } : p));
      const ort = ortVon(ziel);
      const n = { ...n0, plaetze, schritt: ort === null ? "fertig" as const : "verdacht" as const };
      if (ort !== null) return notiz(n, `${ich.name} geht zum Ort ${ORTE[ort].name}.`);
      const [wa, wb] = "w" in ziel ? WEGE[ziel.w] : [DORFPLATZ, DORFPLATZ];
      const hin = (k: number) => (k === DORFPLATZ ? "Dorfplatz" : ORTE[k].name);
      return notiz(n, "k" in ziel ? `${ich.name} geht zum Dorfplatz.` : `${ich.name} bleibt auf dem Weg zwischen ${hin(wa)} und ${hin(wb)} stehen.`);
    }
    case "zugEnde":
      if (!darfZiehen(s, von) || s.schritt === "wuerfeln" || (s.schritt === "ziehen" && s.modus === "karte" && !s.wurf) || s.db!.warte) return null;
      if (s.schritt === "ziehen" && s.modus === "schnell") return null;
      return { ...n0, weiter: s.db!.zug };
    case "ueberspringen": {
      if (!leitung || s.phase !== "spiel" || !s.db || s.db.warte) return null;
      const p = s.plaetze[s.db.dran];
      if (!p || p.bot || da.includes(p.id)) return null;
      return notiz({ ...n0, weiter: s.db.zug }, `${p.name} ist nicht da, der Zug wird übersprungen.`);
    }
    case "neu":
      if (!leitung) return null;
      return { ...n0, phase: "warten", plaetze: [], db: null, log: [], weiter: null };
  }
  return null;
}

/** Takt der Leitung: Warteraum füllen, abwesende Menschen nach 90 Sekunden überspringen. */
export function fTakt(s: FStand, jetzt: number, anwesend: Anwesend[]): FStand | null {
  const leute = mitspieler(anwesend);
  if (s.phase === "warten") {
    const neu = leute.map((p) => ({ uid: p.uid, name: p.name }));
    const gleich = neu.length === s.spieler.length && neu.every((p, k) => s.spieler[k]?.uid === p.uid && s.spieler[k]?.name === p.name);
    return gleich ? null : { ...s, spieler: neu };
  }
  if (s.phase !== "spiel" || !s.db || s.db.warte || s.weiter !== null) return null;
  const p = s.plaetze[s.db.dran];
  const da = leute.map((x) => x.uid);
  if (p && !p.bot && !da.includes(p.id) && jetzt - s.zugSeit > ABWESEND_MS) return fAktion(s, { a: "ueberspringen" }, s.host, jetzt, da);
  return null;
}

/** Zug eines Bots auf der Karte: Richtung des besten Orts aus der Liste der Bot-Funktion. */
export function botZiel(s: FStand, orte: number[]): Pos | null {
  if (!s.db) return null;
  const ich = s.plaetze[s.db.dran], hier = ortVon(ich.pos);
  const liste = orte.filter((o) => Number.isInteger(o) && o >= 0 && o < ORTE.length && o !== hier);
  if (!liste.length) return null;
  if (s.modus === "schnell") return { k: liste[0] };
  if (!s.wurf) return null;
  const moeglich = ziele(ich.pos, s.wurf, s.startOrt);
  // ein Ort aus der oberen Hälfte der Liste, der jetzt erreichbar ist, sonst in Richtung des besten
  const gut = liste.slice(0, Math.max(2, Math.ceil(liste.length / 2)));
  for (const o of gut) if (moeglich.some((p) => "k" in p && p.k === o)) return { k: o };
  return richtung(ich.pos, s.wurf, liste[0], s.startOrt);
}
/** Soll der Bot statt zu würfeln die Abkürzung nehmen? */
export function botAbkuerzung(s: FStand, orte: number[]): boolean {
  if (!s.db || s.modus !== "karte") return false;
  const hier = ortVon(s.plaetze[s.db.dran].pos), ziel = hier === null ? null : abkuerzung(hier);
  return ziel !== null && orte.slice(0, 2).includes(ziel);
}
