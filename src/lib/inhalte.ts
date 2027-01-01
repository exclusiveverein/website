import { useEffect } from "react";
import { db } from "./supabase";

// Inhalte der Seite (Termine, Orte, Chronik, Treffen, Regeln) stehen nicht im öffentlichen Code,
// sondern in privat.inhalte. Nach dem Login lädt <Zugang> sie einmal und füllt diese Behälter.
// Die Behälter werden nur verändert, nie ersetzt, damit alle Importe dieselben Objekte sehen.

type Paare = [string, string][];
export type Ablauftag = { tag: string; datum: string; punkte: Paare; essen?: string[] };
/** `ergebnisse`: nach der Versammlung gesetzt, dann zeigt die Treffen-Seite Ergebnisse statt Einladung. */
export type Jhv = { wann: string; wo: string; wer: string; frist: string; tagesordnung: string[]; ergebnisse?: string[] };
export type Wanderung = { titel: string; text: string; kennzahlen: Paare; stopps: { name: string; info: string; x: number; y: number }[]; hinweis: string };
export type ZimmerPlan = { stand: string; hinweis: string; haeuser: { name: string; info: string; zimmer: { name: string; wer: string; frei: string }[] }[] };
/** Was zu einem Treffen gehört (Schlüssel „treffen“, je GT). Alles optional: Eine Treffen-Seite zeigt nur, was da ist. */
export type TreffenInhalt = { ablauf?: Ablauftag[]; turnier?: string; jhv?: Jhv; wanderung?: Wanderung; zimmer?: ZimmerPlan };
export type Termin = { name: string; art: string; zeitraum: string; start: Date; ende: Date; gt: string; ort: { name: string; link: string } };

export const INHALT = {
  chronik: [] as { jahr: number; orte: string[] }[],
  lage: {} as Record<string, [number, number] | null>,
  zeiten: {} as Record<number, string[]>,
  orte: {} as Record<string, { name: string; link: string }>,
  termine: [] as Termin[],
  treffen: {} as Record<string, TreffenInhalt>,
  /** Bekannte Namen der Spiele (Schlüssel „spielnamen“: Spiel-Id → Name). Nur für Mitglieder, nie im Code. */
  spielnamen: {} as Record<string, string>,
  /** Zusätzliche Wörter für die Ratespiele (Schlüssel „woerter_extra“): Name der Liste, Malwörter, Wer-bin-ich-Begriffe je Stufe,
   *  Decknamen-Wörter und deren Oberbegriffe für die Bots. Nur für Mitglieder, nie im Code. */
  woerter: { name: "", malen: [] as string[], raten: { leicht: [] as string[], mittel: [] as string[], schwer: [] as string[] }, decknamen: [] as string[], begriffe: {} as Record<string, string[]> },
  regeln: {
    beerpong: { ablauf: [] as Paare, regeln: [] as Paare },
    flunkyball: { ablauf: [] as Paare, strafen: [] as Paare },
    ragecage: { ablauf: [] as Paare, regeln: [] as Paare },
    kingscup: { ablauf: [] as Paare, karten: [] as [string, string, string][], regeln: [] as Paare },
    busfahren: { ablauf: [] as Paare, regeln: [] as Paare },
    montagsmaler: { ablauf: [] as Paare, regeln: [] as Paare },
    werbinich: { ablauf: [] as Paare, regeln: [] as Paare },
    stadtlandfluss: { ablauf: [] as Paare, regeln: [] as Paare },
    gildenland: { ablauf: [] as Paare, regeln: [] as Paare },
    decknamen: { ablauf: [] as Paare, regeln: [] as Paare },
    kneipentour: { ablauf: [] as Paare, regeln: [] as Paare },
    fassdieb: { ablauf: [] as Paare, regeln: [] as Paare },
    glueckskiste: { ablauf: [] as Paare, regeln: [] as Paare },
  },
};

let geladen = false;
export const inhalteGeladen = () => geladen;

const datum = (s: string) => { const [j, m, t] = s.split("-").map(Number); return new Date(j, m - 1, t); };
function ersetzen<T>(ziel: T[], neu: T[] | undefined) { ziel.splice(0, ziel.length, ...(neu ?? [])); }
function ueberschreiben(ziel: Record<string, unknown>, neu: Record<string, unknown> | undefined) {
  for (const k of Object.keys(ziel)) delete ziel[k];
  Object.assign(ziel, neu ?? {});
}

type Roh = Omit<typeof INHALT, "termine"> & { termine: { name: string; art: string; zeitraum: string; start: string; ende: string; gt: string; ort: string }[] };

/** Lädt alle Inhalte für freigeschaltete Mitglieder. Gibt false zurück, wenn das nicht geklappt hat. */
export async function inhalteLaden() {
  const { data } = await db.rpc("inhalte_laden");
  const r = data as { ok: boolean; inhalte?: Partial<Roh> } | null;
  if (!r?.ok || !r.inhalte) return false;
  const d = r.inhalte;
  ersetzen(INHALT.chronik, d.chronik);
  ueberschreiben(INHALT.lage, d.lage);
  ueberschreiben(INHALT.zeiten, d.zeiten);
  ueberschreiben(INHALT.orte, d.orte);
  ersetzen(INHALT.termine, (d.termine ?? []).map((t) => ({ ...t, start: datum(t.start), ende: datum(t.ende), ort: INHALT.orte[t.ort] ?? { name: t.ort, link: "" } })));
  ueberschreiben(INHALT.treffen, d.treffen);
  ueberschreiben(INHALT.spielnamen, d.spielnamen);
  const w = (d as { woerter_extra?: Partial<typeof INHALT.woerter> }).woerter_extra ?? {};
  INHALT.woerter.name = typeof w.name === "string" ? w.name : "";
  ersetzen(INHALT.woerter.malen, Array.isArray(w.malen) ? w.malen : []);
  for (const st of ["leicht", "mittel", "schwer"] as const) ersetzen(INHALT.woerter.raten[st], Array.isArray(w.raten?.[st]) ? w.raten![st] : []);
  ersetzen(INHALT.woerter.decknamen, Array.isArray(w.decknamen) ? w.decknamen : []);
  ueberschreiben(INHALT.woerter.begriffe, w.begriffe && typeof w.begriffe === "object" ? w.begriffe : {});
  for (const s of ["beerpong", "flunkyball", "ragecage", "kingscup", "busfahren", "montagsmaler", "werbinich", "stadtlandfluss", "gildenland", "decknamen", "kneipentour", "fassdieb", "glueckskiste"] as const) Object.assign(INHALT.regeln[s], d.regeln?.[s] ?? {});
  geladen = true;
  return true;
}

/** Name eines Spiels für Mitglieder: der bekannte Name aus der Datenbank, sonst unser eigener (nur noch als Rückfall im Code). */
export const spielName = (id: string, eigen: string) => INHALT.spielnamen[id] || eigen;
/** Setzt den Titel im Browser-Tab auf den bekannten Namen (im Code steht nur der eigene). */
export function useSpielTitel(id: string | null, eigen: string) {
  useEffect(() => { document.title = `${id ? spielName(id, eigen) : eigen} – Exclusive. e.V.`; }, [id, eigen]);
}
