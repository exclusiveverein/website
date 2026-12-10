import { CHRONIK, ZEITEN } from "./chronik";
import { INHALT } from "./inhalte";

// Termine und Orte liegen in privat.inhalte und werden nach dem Login geladen (siehe inhalte.ts).
export const ORTE = INHALT.orte;
export const TERMINE = INHALT.termine;

const ART: Record<string, string> = { Mai: "Camping", Herbst: "Herbst-GT", Silvester: "Silvester" };

/** Alle GTs mit bekannter Jahreszeit (ab 2023), neueste zuerst, als Auswahl für Turniere. */
export function gtListe() {
  return CHRONIK.flatMap((c) => c.orte.map((ort, i) => {
    const zeit = ZEITEN[c.jahr]?.[i];
    return zeit ? [{ gt: `${c.jahr}-${i + 1}`, titel: `${ART[zeit] ?? zeit} ${c.jahr}`, ort }] : [];
  }).flat()).sort((a, b) => b.gt.localeCompare(a.gt));
}
export const gtTitel = (gt: string | null | undefined) => gtListe().find((g) => g.gt === gt);
/** GT für „Wer ist dabei“: ein Treffen bleibt bis einen Kalendermonat nach seinem Ende stehen, danach kommt das nächste. */
export const anwesenheitsGt = () => {
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  return TERMINE.find((t) => new Date(t.ende.getFullYear(), t.ende.getMonth() + 1, t.ende.getDate()) > heute)?.gt;
};
/** Das nächste oder gerade laufende GT. */
export const naechstesGt = () => { const heute = new Date(); heute.setHours(0, 0, 0, 0); return TERMINE.find((t) => t.ende >= heute)?.gt; };
/** Seite eines Treffens. */
export const treffenLink = (gt: string) => `/treffen/?gt=${gt}`;
/** Turnierspiel eines Treffens: Silvester Beerpong, sonst Flunkyball. */
export const spielFuer = (art: string | undefined) => (art === "Silvester" ? "beerpong" : "flunkyball") as "beerpong" | "flunkyball";
