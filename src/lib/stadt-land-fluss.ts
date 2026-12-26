import { mitspieler, type Anwesend } from "./party-kanal";
import { LISTEN, STANDARD, VORAUSWAHL } from "./slf-woerter";
import { jeStufe, type Stufe } from "./spielhalle/typen";

export type SKat = { id: string; name: string };
export type SSpieler = { uid: string; name: string; punkte: number };
export type SStand = {
  host: string; seq: number; jetzt: number;
  phase: "warten" | "schreiben" | "pruefen" | "ende";
  spieler: SSpieler[]; bots: number;
  /** Stufe: welche Buchstaben drankommen und wie viel die Bots wissen */
  stufe: Stufe;
  kategorien: SKat[]; runden: number; dauer: number; stopp: boolean; thema: "silvester" | "klassisch";
  runde: number; buchstabe: string | null; benutzt: string[];
  /** Ende der Schreibzeit in Uhrzeit der Leitung */
  bis: number | null;
  gestoppt: string | null;
  /** wie viele Felder jemand schon ausgefüllt hat (für den Beamer) */
  fortschritt: Record<string, number>;
  antworten: Record<string, string[]>;
  /** „uid|kategorie“ → wer findet, dass die Antwort nicht zählt */
  veto: Record<string, string[]>;
  fertig: string[];
  letzte: Record<string, number>;
};
export type SAktion =
  | { a: "einstellen"; kategorien?: SKat[]; runden?: number; dauer?: number; stopp?: boolean; thema?: SStand["thema"]; bots?: number; stufe?: Stufe }
  | { a: "start" } | { a: "neu" } | { a: "weiter" }
  | { a: "fortschritt"; n: number }
  | { a: "stopp" }
  | { a: "antworten"; werte: string[] }
  | { a: "veto"; fuer: string; kat: number; an: boolean }
  | { a: "fertig"; an: boolean };

/** Q, X und Y lassen wir weg, dafür gibt es kaum Antworten. */
export const BUCHSTABEN = "ABCDEFGHIJKLMNOPRSTUVWZ".split("");
/** Leicht: nur Buchstaben, mit denen in jeder Kategorie viel anfängt. Schwer: seltene Buchstaben kommen doppelt so oft. */
const LEICHT = "ABDEFGHKLMNPRSTW".split(""), SELTEN = "CIJOUVZ".split("");
export const buchstabenFuer = (stufe: Stufe) => stufe === "leicht" ? LEICHT : stufe === "schwer" ? [...BUCHSTABEN, ...SELTEN] : BUCHSTABEN;
export const STOPP_MS = 10000;
export const istBot = (uid: string) => uid.startsWith("bot-");

export const anfang = (): Omit<SStand, "host" | "seq" | "jetzt"> => ({
  phase: "warten", spieler: [], bots: 0, stufe: "mittel",
  kategorien: STANDARD.filter((k) => VORAUSWAHL.includes(k.id)), runden: 5, dauer: 90, stopp: true, thema: "klassisch",
  runde: 0, buchstabe: null, benutzt: [], bis: null, gestoppt: null, fortschritt: {}, antworten: {}, veto: {}, fertig: [], letzte: {},
});

/** Für Vergleiche: klein, ohne Umlaute und Sonderzeichen. */
export const normal = (w: string) => w.toLowerCase().normalize("NFKC")
  .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[éèê]/g, "e")
  .replace(/[^a-z0-9]/g, "");
const ohneArtikel = (w: string) => w.trim().replace(/^(der|die|das|the|le|la|el)\s+/i, "");
/** Anfangsbuchstabe ohne Artikel, Ä zählt als A. */
export const anfangsbuchstabe = (w: string) => ohneArtikel(w).normalize("NFD").replace(/[\u0300-\u036f]/g, "").charAt(0).toUpperCase();
const BEKANNT = Object.fromEntries(Object.entries(LISTEN).map(([k, l]) => [k, new Set(l.map((w) => normal(ohneArtikel(w))))]));
export const bekannt = (kat: string, w: string) => BEKANNT[kat]?.has(normal(ohneArtikel(w))) ?? false;
export const hatListe = (kat: string) => kat in LISTEN;

export type Bewertung = { text: string; status: "ok" | "leer" | "buchstabe" | "veto"; bekannt: boolean; gleich: boolean; punkte: number; gegen: number };

/**
 * Punkte nach den üblichen Regeln: 20, wenn nur du in der Kategorie etwas Gültiges hast, 10 für eine eigene Antwort,
 * 5, wenn jemand dasselbe hat. Leer, falscher Anfangsbuchstabe oder von der Mehrheit abgelehnt: 0.
 */
export function wertung(s: SStand): Record<string, Bewertung[]> {
  const menschen = s.spieler.filter((p) => !istBot(p.uid)).length;
  const raus: Record<string, Bewertung[]> = {};
  for (const p of s.spieler) raus[p.uid] = [];
  s.kategorien.forEach((k, i) => {
    const liste = s.spieler.map((p) => {
      const text = (s.antworten[p.uid]?.[i] ?? "").trim();
      const gegen = (s.veto[`${p.uid}|${i}`] ?? []).length;
      const andere = menschen - (istBot(p.uid) ? 0 : 1);
      const status: Bewertung["status"] = !text ? "leer" : anfangsbuchstabe(text) !== s.buchstabe ? "buchstabe" : andere > 0 && gegen * 2 > andere ? "veto" : "ok";
      return { uid: p.uid, b: { text, status, bekannt: !!text && bekannt(k.id, text), gleich: false, punkte: 0, gegen } as Bewertung };
    });
    const gueltig = liste.filter((x) => x.b.status === "ok");
    for (const x of gueltig) {
      const gleich = gueltig.some((y) => y !== x && normal(ohneArtikel(y.b.text)) === normal(ohneArtikel(x.b.text)));
      x.b.gleich = gleich;
      x.b.punkte = gueltig.length === 1 ? 20 : gleich ? 5 : 10;
    }
    for (const x of liste) raus[x.uid][i] = x.b;
  });
  return raus;
}

const summe = (b: Bewertung[]) => b.reduce((a, x) => a + (x?.punkte ?? 0), 0);

/** Antworten der Bots: meist ein Wort aus der Liste, manchmal nichts. Ohne Liste (z. B. Name, eigene Kategorien) bleibt das Feld leer. */
export function botAntworten(s: SStand, zufall: () => number = Math.random): string[] {
  return s.kategorien.map((k) => {
    const passend = (LISTEN[k.id] ?? []).filter((w) => anfangsbuchstabe(w) === s.buchstabe);
    return passend.length && zufall() < jeStufe(s.stufe ?? "mittel", 0.45, 0.7, 0.92) ? passend[Math.floor(zufall() * passend.length)] : "";
  });
}

function neueRunde(s: SStand, jetzt: number, zufall: () => number = Math.random): SStand {
  const alle = buchstabenFuer(s.stufe ?? "mittel");
  const frei = alle.filter((b) => !s.benutzt.includes(b));
  const pool = frei.length ? frei : alle;
  const buchstabe = pool[Math.floor(zufall() * pool.length)];
  return {
    ...s, phase: "schreiben", runde: s.runde + 1, buchstabe, benutzt: frei.length ? [...s.benutzt, buchstabe] : [buchstabe],
    bis: jetzt + s.dauer * 1000, gestoppt: null, fortschritt: {}, antworten: {}, veto: {}, fertig: [],
  };
}

function zumPruefen(s: SStand): SStand {
  const antworten = { ...s.antworten };
  const fortschritt = { ...s.fortschritt };
  for (const p of s.spieler) if (istBot(p.uid)) { antworten[p.uid] = botAntworten(s); fortschritt[p.uid] = antworten[p.uid].filter((w) => w.trim()).length; }
  return { ...s, phase: "pruefen", bis: null, antworten, fortschritt };
}

function punkteEintragen(s: SStand, jetzt: number): SStand {
  const w = wertung(s), letzte: Record<string, number> = {};
  const spieler = s.spieler.map((p) => { letzte[p.uid] = summe(w[p.uid] ?? []); return { ...p, punkte: p.punkte + letzte[p.uid] }; });
  const n = { ...s, spieler, letzte };
  return s.runde >= s.runden ? { ...n, phase: "ende", bis: null } : neueRunde(n, jetzt);
}

const bots = (n: number): SSpieler[] => Array.from({ length: n }, (_, i) => ({ uid: `bot-${i + 1}`, name: `Bot ${i + 1}`, punkte: 0 }));

export function sAktion(s: SStand, a: SAktion, von: string, name: string, jetzt: number, da: string[]): SStand | null {
  const leitung = von === s.host, dabei = s.spieler.some((p) => p.uid === von);
  switch (a.a) {
    case "einstellen": {
      if (!leitung || s.phase !== "warten") return null;
      const kategorien = a.kategorien ? a.kategorien.filter((k) => k.name.trim()).slice(0, 12) : s.kategorien;
      return {
        ...s, kategorien: kategorien.length ? kategorien : s.kategorien,
        runden: a.runden ? Math.min(15, Math.max(1, a.runden)) : s.runden,
        dauer: a.dauer ? Math.min(300, Math.max(30, a.dauer)) : s.dauer,
        stopp: a.stopp ?? s.stopp, thema: a.thema ?? s.thema,
        bots: a.bots === undefined ? s.bots : Math.min(8, Math.max(0, a.bots)),
        stufe: a.stufe ?? s.stufe ?? "mittel",
      };
    }
    case "start": {
      if (!leitung || (s.phase !== "warten" && s.phase !== "ende")) return null;
      const menschen = s.spieler.filter((p) => !istBot(p.uid) && da.includes(p.uid)).map((p) => ({ ...p, punkte: 0 }));
      if (!menschen.length) return null;
      return neueRunde({ ...s, spieler: [...menschen, ...bots(s.bots)], runde: 0, benutzt: [], letzte: {} }, jetzt);
    }
    case "neu":
      if (!leitung) return null;
      return { ...s, phase: "warten", runde: 0, buchstabe: null, bis: null, gestoppt: null, antworten: {}, veto: {}, fertig: [], letzte: {},
        spieler: s.spieler.filter((p) => !istBot(p.uid)).map((p) => ({ ...p, punkte: 0 })) };
    case "weiter":
      if (!leitung) return null;
      if (s.phase === "schreiben") return zumPruefen(s);
      if (s.phase === "pruefen") return punkteEintragen(s, jetzt);
      return null;
    case "fortschritt":
      if (s.phase !== "schreiben" || !dabei || s.fortschritt[von] === a.n) return null;
      return { ...s, fortschritt: { ...s.fortschritt, [von]: Math.max(0, Math.min(s.kategorien.length, a.n)) } };
    case "stopp":
      if (s.phase !== "schreiben" || !s.stopp || !dabei || s.gestoppt) return null;
      return { ...s, gestoppt: name, bis: Math.min(s.bis ?? jetzt + STOPP_MS, jetzt + STOPP_MS) };
    case "antworten":
      if ((s.phase !== "schreiben" && s.phase !== "pruefen") || !dabei) return null;
      return { ...s, antworten: { ...s.antworten, [von]: s.kategorien.map((_, i) => String(a.werte[i] ?? "").slice(0, 60)) } };
    case "veto": {
      if (s.phase !== "pruefen" || !dabei || a.fuer === von || istBot(von)) return null;
      // nur echte Kategorien, echte Mitspieler und Antworten, die es gibt
      if (!Number.isInteger(a.kat) || a.kat < 0 || a.kat >= s.kategorien.length || !s.spieler.some((p) => p.uid === a.fuer)) return null;
      if (a.an && !String(s.antworten[a.fuer]?.[a.kat] ?? "").trim()) return null;
      const k = `${a.fuer}|${a.kat}`, alt = s.veto[k] ?? [];
      const neu = a.an ? [...new Set([...alt, von])] : alt.filter((u) => u !== von);
      return { ...s, veto: { ...s.veto, [k]: neu } };
    }
    case "fertig": {
      if (s.phase !== "pruefen" || !dabei) return null;
      const fertig = a.an ? [...new Set([...s.fertig, von])] : s.fertig.filter((u) => u !== von);
      return { ...s, fertig };
    }
  }
}

/** Takt der Leitung: Warteraum füllen, Zeit ablaufen lassen, weiter, wenn alle „Passt“ gedrückt haben. */
export function sTakt(s: SStand, jetzt: number, anwesend: Anwesend[]): SStand | null {
  const leute = mitspieler(anwesend), da = leute.map((p) => p.uid);
  if (s.phase === "warten") {
    const neu = leute.map((p) => ({ uid: p.uid, name: p.name, punkte: 0 }));
    const gleich = neu.length === s.spieler.length && neu.every((p, i) => s.spieler[i]?.uid === p.uid && s.spieler[i]?.name === p.name);
    return gleich ? null : { ...s, spieler: neu };
  }
  if (s.phase === "schreiben" && s.bis && jetzt > s.bis) return zumPruefen(s);
  if (s.phase === "pruefen") {
    const menschen = s.spieler.filter((p) => !istBot(p.uid) && da.includes(p.uid));
    if (menschen.length && menschen.every((p) => s.fertig.includes(p.uid))) return punkteEintragen(s, jetzt);
  }
  return null;
}
