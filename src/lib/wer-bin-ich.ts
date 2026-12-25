import { mitspieler, type Anwesend } from "./party-kanal";
import { mischen, type RatKategorie } from "./partywoerter";
import type { Stufe } from "./spielhalle/typen";

export type WSpieler = { uid: string; name: string };
export type WStand = {
  host: string; seq: number; jetzt: number;
  phase: "warten" | "zettel" | "spielen" | "ende";
  /** Reihenfolge am Tisch: jeder schreibt den Zettel für die nächste Person */
  spieler: WSpieler[];
  dran: string | null; zuege: number;
  /** in der Reihenfolge, in der erraten wurde */
  erraten: string[];
  /** für wen schon ein Zettel da ist */
  fertig: string[];
  zeit: number; bis: number | null;
  kategorie: RatKategorie; thema: "silvester" | "klassisch";
  /** Stufe der Vorschläge und gezogenen Zettel (fehlt in alten Ständen: mittel) */
  stufe?: Stufe;
  spiel: number;
};
export type WAktion =
  | { a: "einstellen"; zeit?: number; kategorie?: RatKategorie; thema?: WStand["thema"]; stufe?: Stufe }
  | { a: "start" } | { a: "neu" } | { a: "weiter" }
  | { a: "db"; fertig: string[]; erraten: string[] };
export type WExtra = { x: "ping" };
export type Zettel = { fuer: string; von: string; begriff: string | null; erraten: boolean };

export const anfang = (): Omit<WStand, "host" | "seq" | "jetzt"> => ({
  phase: "warten", spieler: [], dran: null, zuege: 0, erraten: [], fertig: [], zeit: 0, bis: null, kategorie: "figuren", thema: "klassisch", stufe: "mittel", spiel: 0,
});

/** Für wen schreibe ich? Die Person nach mir. */
export const zielVon = (s: WStand, uid: string | null) => {
  const i = s.spieler.findIndex((p) => p.uid === uid);
  return i < 0 || s.spieler.length < 2 ? null : s.spieler[(i + 1) % s.spieler.length];
};

function weiter(s: WStand, jetzt: number, erraten = s.erraten): WStand {
  const n = s.spieler.length, ab = Math.max(0, s.spieler.findIndex((p) => p.uid === s.dran));
  for (let k = 1; k <= n; k++) {
    const p = s.spieler[(ab + k) % n];
    if (!erraten.includes(p.uid)) return { ...s, erraten, dran: p.uid, zuege: s.zuege + 1, bis: s.zeit ? jetzt + s.zeit * 1000 : null };
  }
  return { ...s, erraten, phase: "ende", dran: null, bis: null };
}
const gleich = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

export function wAktion(s: WStand, a: WAktion, von: string, jetzt: number, da: string[]): WStand | null {
  const leitung = von === s.host;
  switch (a.a) {
    case "einstellen":
      if (!leitung || s.phase !== "warten") return null;
      return { ...s, zeit: a.zeit ?? s.zeit, kategorie: a.kategorie ?? s.kategorie, thema: a.thema ?? s.thema, stufe: a.stufe ?? s.stufe ?? "mittel" };
    case "start": {
      if (!leitung || (s.phase !== "warten" && s.phase !== "ende")) return null;
      const spieler = mischen(s.spieler.filter((p) => da.includes(p.uid)));
      if (!spieler.length) return null;
      return { ...s, phase: "zettel", spieler, dran: null, zuege: 0, erraten: [], fertig: [], bis: null, spiel: s.spiel + 1 };
    }
    case "neu":
      if (!leitung) return null;
      return { ...s, phase: "warten", dran: null, erraten: [], fertig: [], bis: null };
    case "weiter":
      if (s.phase !== "spielen" || !(leitung || von === s.dran)) return null;
      return weiter(s, jetzt);
    case "db": {
      if (!leitung) return null;
      const uids = s.spieler.map((p) => p.uid);
      const fertig = a.fertig.filter((u) => uids.includes(u));
      if (s.phase === "zettel") {
        if (uids.every((u) => fertig.includes(u))) return { ...s, fertig, phase: "spielen", erraten: [], dran: s.spieler[0].uid, zuege: 1, bis: s.zeit ? jetzt + s.zeit * 1000 : null };
        return gleich(fertig, s.fertig) ? null : { ...s, fertig };
      }
      if (s.phase !== "spielen") return null;
      const db = a.erraten.filter((u) => uids.includes(u));
      const erraten = [...s.erraten.filter((u) => db.includes(u)), ...db.filter((u) => !s.erraten.includes(u))];
      if (gleich(erraten, s.erraten)) return null;
      if (uids.length === 1 ? erraten.length === 1 : erraten.length >= uids.length - 1) return { ...s, erraten, phase: "ende", dran: null, bis: null };
      return s.dran && erraten.includes(s.dran) ? weiter(s, jetzt, erraten) : { ...s, erraten };
    }
  }
}

export function wTakt(s: WStand, jetzt: number, anwesend: Anwesend[]): WStand | null {
  const leute = mitspieler(anwesend);
  if (s.phase === "warten") {
    const neu = leute.map((p) => ({ uid: p.uid, name: p.name }));
    return gleich(neu.map((p) => `${p.uid}:${p.name}`), s.spieler.map((p) => `${p.uid}:${p.name}`)) ? null : { ...s, spieler: neu };
  }
  const umbenannt = s.spieler.some((p) => { const l = leute.find((x) => x.uid === p.uid); return l && l.name !== p.name; });
  const n = umbenannt ? { ...s, spieler: s.spieler.map((p) => ({ ...p, name: leute.find((x) => x.uid === p.uid)?.name ?? p.name })) } : s;
  // Zeit pro Zug abgelaufen: nächste Person (gesperrte Handys werden nicht übersprungen, das macht die Leitung von Hand)
  if (n.phase === "spielen" && n.bis && jetzt > n.bis) return weiter(n, jetzt);
  return umbenannt ? n : null;
}
