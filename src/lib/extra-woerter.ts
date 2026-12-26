import { INHALT } from "./inhalte";
import { MALEN, RATEN, ratWoerter, type MalKategorie, type RatKategorie } from "./partywoerter";
import type { Stufe } from "./spielhalle/typen";

/* Zusätzliche Wörter für Montagsmaler, Wer bin ich und Decknamen. Sie stehen nur in der Datenbank (privat.inhalte → woerter_extra),
   samt Namen der Liste; im Code heißt die Kategorie nur „extra“. Fehlt die Liste, gibt es die Kategorie nicht. */

export const extraName = () => INHALT.woerter.name || "Zusatzwörter";

export const malKategorien = (): MalKategorie[] => [...(Object.keys(MALEN) as MalKategorie[]), ...(INHALT.woerter.malen.length ? ["extra" as const] : [])];
export const malName = (k: MalKategorie) => (k === "extra" ? extraName() : MALEN[k].name);
export const malListe = (k: MalKategorie): readonly string[] => (k === "extra" ? INHALT.woerter.malen : MALEN[k].woerter);

export const ratKategorien = (): RatKategorie[] => [...(Object.keys(RATEN) as RatKategorie[]), ...(INHALT.woerter.raten.mittel.length ? ["extra" as const] : [])];
export const ratName = (k: RatKategorie) => (k === "extra" ? extraName() : RATEN[k].name);
/** Begriffe für Vorschläge und gezogene Zettel; die Extra-Liste hat dieselben Stufen, fehlt eine, nimmt sie die mittlere. */
export function ratListe(k: RatKategorie, stufe: Stufe = "mittel"): readonly string[] {
  if (k !== "extra") return ratWoerter(k, stufe);
  const r = INHALT.woerter.raten;
  return r[stufe].length ? r[stufe] : r.mittel;
}

/** Oberbegriffe der Decknamen-Bots: eigene plus die aus der Extra-Liste (gleich benannte werden zusammengelegt). */
export function alleBegriffe(basis: Record<string, string[]>): Record<string, string[]> {
  const extra = INHALT.woerter.begriffe;
  if (!Object.keys(extra).length) return basis;
  const raus: Record<string, string[]> = { ...basis };
  for (const [b, l] of Object.entries(extra)) if (Array.isArray(l)) raus[b] = [...new Set([...(raus[b] ?? []), ...l])];
  return raus;
}
