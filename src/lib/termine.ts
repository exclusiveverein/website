import { CHRONIK, ZEITEN } from "./chronik";
const d = (j: number, m: number, t: number) => new Date(j, m - 1, t);

export const ORTE = {
  herbstein: { name: "CVJM-Feriendorf Herbstein", link: "https://www.cvjm-feriendorf.de/" },
  weissensee: { name: "Campingplatz Weißensee", link: "https://campingplatz-weissensee.de/" },
} as const;

export const TERMINE = [
  { name: "Silvester", art: "Silvester", zeitraum: "31.12.2026 – 03.01.2027", start: d(2026, 12, 31), ende: d(2027, 1, 3), gt: "2026-3", ort: ORTE.herbstein },
  { name: "Camping", art: "Mai", zeitraum: "20.05. – 23.05.2027", start: d(2027, 5, 20), ende: d(2027, 5, 23), gt: "2027-1", ort: ORTE.weissensee },
  { name: "Herbst-GT", art: "Herbst", zeitraum: "23.09. – 26.09.2027", start: d(2027, 9, 23), ende: d(2027, 9, 26), gt: "2027-2", ort: ORTE.herbstein },
  { name: "Silvester", art: "Silvester", zeitraum: "30.12.2027 – 02.01.2028", start: d(2027, 12, 30), ende: d(2028, 1, 2), gt: "2027-3", ort: ORTE.herbstein },
];

const ART: Record<string, string> = { Mai: "Camping", Herbst: "Herbst-GT", Silvester: "Silvester" };

/** Alle GTs mit bekannter Jahreszeit (ab 2023), neueste zuerst, als Auswahl für Turniere. */
export function gtListe() {
  return CHRONIK.flatMap((c) => c.orte.map((ort, i) => {
    const zeit = ZEITEN[c.jahr]?.[i];
    return zeit ? [{ gt: `${c.jahr}-${i + 1}`, titel: `${ART[zeit] ?? zeit} ${c.jahr}`, ort }] : [];
  }).flat()).sort((a, b) => b.gt.localeCompare(a.gt));
}
export const gtTitel = (gt: string | null | undefined) => gtListe().find((g) => g.gt === gt);
/** Das nächste oder gerade laufende GT. */
export const naechstesGt = () => { const heute = new Date(); heute.setHours(0, 0, 0, 0); return TERMINE.find((t) => t.ende >= heute)?.gt; };
