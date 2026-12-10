import { db } from "./supabase";

// Inhalte der Seite (Termine, Orte, Chronik, Pläne, Regeln) stehen nicht im öffentlichen Code,
// sondern in privat.inhalte. Nach dem Login lädt <Zugang> sie einmal und füllt diese Behälter.
// Die Behälter werden nur verändert, nie ersetzt, damit alle Importe dieselben Objekte sehen.

type Paare = [string, string][];
export type Termin = { name: string; art: string; zeitraum: string; start: Date; ende: Date; gt: string; ort: { name: string; link: string } };

export const INHALT = {
  chronik: [] as { jahr: number; orte: string[] }[],
  lage: {} as Record<string, [number, number] | null>,
  zeiten: {} as Record<number, string[]>,
  orte: {} as Record<string, { name: string; link: string }>,
  termine: [] as Termin[],
  silvester: [] as { tag: string; datum: string; punkte: Paare; essen?: string[] }[],
  jhv: { wann: "", wo: "", wer: "", frist: "", tagesordnung: [] as string[] },
  wanderung: { titel: "", text: "", kennzahlen: [] as Paare, stopps: [] as { name: string; info: string; x: number; y: number }[], hinweis: "" },
  regeln: {
    beerpong: { ablauf: [] as Paare, regeln: [] as Paare },
    flunkyball: { ablauf: [] as Paare, strafen: [] as Paare },
    ragecage: { ablauf: [] as Paare, regeln: [] as Paare },
  },
  texte: { teaser: "" },
  zimmer: { gt: "", stand: "", hinweis: "", haeuser: [] as { name: string; info: string; zimmer: { name: string; wer: string; frei: string }[] }[] },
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
  ersetzen(INHALT.silvester, d.silvester);
  Object.assign(INHALT.jhv, d.jhv ?? {});
  Object.assign(INHALT.wanderung, d.wanderung ?? {});
  for (const s of ["beerpong", "flunkyball", "ragecage"] as const) Object.assign(INHALT.regeln[s], d.regeln?.[s] ?? {});
  Object.assign(INHALT.texte, d.texte ?? {});
  Object.assign(INHALT.zimmer, { gt: "", stand: "", hinweis: "", haeuser: [] }, d.zimmer ?? {});
  geladen = true;
  return true;
}
