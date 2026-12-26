import { mitspieler, type Anwesend } from "./party-kanal";
import { normal } from "./stadt-land-fluss";
import { BEGRIFFE } from "./decknamen-begriffe";
import { jeStufe, type Stufe } from "./spielhalle/typen";

/* Decknamen: zwei Teams, je eine Person gibt Hinweise (ein Wort und eine Zahl), der Rest des Teams rät.
   Welche Karte zu welchem Team gehört, weiß nur die Datenbank (privat.dn_runde) und gibt es nur den Hinweisgebern.
   Der Stand hier ist öffentlich: aufgedeckte Farben stehen erst drin, wenn die Datenbank sie beim Aufdecken genannt hat. */

export type Team = "rot" | "blau";
export type Farbe = Team | "neutral" | "kater";
export type DSpieler = { uid: string; name: string; team: Team | null };
export type Hinweis = { wort: string; zahl: number; team: Team };
export type DStand = {
  host: string; seq: number; jetzt: number;
  phase: "warten" | "hinweis" | "raten" | "ende";
  spieler: DSpieler[];
  spione: Record<Team, string | null>;
  /** Runde der Datenbank (dn_runde.runde), damit Hinweisgeber den richtigen Schlüssel laden */
  runde: number;
  woerter: string[];
  offen: (Farbe | null)[];
  /** Am Ende: alle Farben, auch die nicht geratenen (sonst null) */
  aufloesung: (Farbe | null)[] | null;
  beginnt: Team;
  dran: Team;
  hinweis: Hinweis | null;
  /** Wie oft das Team noch tippen darf (Zahl + 1, bei 0 oder ∞ unbegrenzt) */
  uebrig: number;
  /** Karte, die gerade aufgedeckt wird (die Leitung fragt die Datenbank) */
  ausstehend: number | null;
  /** Wer welche Karte vorgeschlagen hat (Teammitglieder sehen es, die Leitung deckt erst bei Bestätigung auf) */
  vorschlag: Record<string, number>;
  gewinner: Team | null;
  grund: "alle" | "kater" | null;
  verlauf: { team: Team; wort: string; zahl: number; getippt: { wort: string; farbe: Farbe }[]; schluss?: "aufgehoert" | "zeit" }[];
  /** Sekunden pro Zug, 0 = ohne Uhr */
  zeit: number;
  bis: number | null;
  thema: "silvester" | "klassisch";
  stand: Record<Team, number>;
  /** Bots je Team (uid „bot-<team>-<n>“). Bot-Hinweise rechnet die Datenbank aus dem Plan aus (dn_bot_hinweis). */
  bots?: Record<Team, number>;
  botStufe?: Stufe;
  /** Frühester Zeitpunkt für den nächsten Bot-Schritt */
  botBis?: number;
  /** Welche Wörter auf den Tisch kommen: eigene Liste, gemischt mit der Extra-Liste aus der Datenbank, oder nur diese */
  woerterWahl?: WoerterWahl;
};
export type WoerterWahl = "allgemein" | "gemischt" | "extra";
export type DAktion =
  | { a: "einstellen"; zeit?: number; thema?: DStand["thema"]; botStufe?: Stufe; woerterWahl?: WoerterWahl }
  | { a: "bots"; team: Team; anzahl: number }
  | { a: "botHinweis"; wort: string; zahl: number }
  | { a: "team"; uid: string; team: Team | null }
  | { a: "spion"; team: Team; uid: string | null }
  | { a: "mischen" }
  | { a: "start"; runde: number; woerter: string[]; beginnt: Team }
  | { a: "neu" }
  | { a: "hinweis"; wort: string; zahl: number }
  | { a: "vorschlag"; nr: number | null }
  | { a: "tippen"; nr: number }
  | { a: "farbe"; nr: number; farbe: Farbe; offen: (Farbe | null)[] }
  | { a: "passen" }
  | { a: "alleOffen"; offen: (Farbe | null)[] };

export const anderes = (t: Team): Team => (t === "rot" ? "blau" : "rot");
export const TEAM_NAME: Record<Team, string> = { rot: "Rot", blau: "Blau" };
/** Wie viele Karten jedes Team hat: das Startteam 9, das andere 8. */
export const ziel = (s: Pick<DStand, "beginnt">, t: Team) => (t === s.beginnt ? 9 : 8);
export const gefunden = (s: Pick<DStand, "offen">, t: Team) => s.offen.filter((f) => f === t).length;

export const anfang = (): Omit<DStand, "host" | "seq" | "jetzt"> => ({
  phase: "warten", spieler: [], spione: { rot: null, blau: null }, runde: 0, woerter: [], offen: Array(25).fill(null), aufloesung: null, beginnt: "rot", dran: "rot",
  hinweis: null, uebrig: 0, ausstehend: null, vorschlag: {}, gewinner: null, grund: null, verlauf: [], zeit: 0, bis: null, thema: "klassisch",
  stand: { rot: 0, blau: 0 }, bots: { rot: 0, blau: 0 }, botStufe: "mittel", botBis: 0, woerterWahl: "allgemein",
});

export const istBot = (uid: string | null | undefined) => !!uid?.startsWith("bot-");
export const MAX_BOTS = 3;
const botSpieler = (bots: Record<Team, number> = { rot: 0, blau: 0 }): DSpieler[] =>
  (["rot", "blau"] as Team[]).flatMap((t) => Array.from({ length: bots[t] }, (_, k) => ({ uid: `bot-${t}-${k + 1}`, name: `Bot ${TEAM_NAME[t]} ${k + 1}`, team: t })));

/** Kann es losgehen? Zwei Hinweisgeber und in jedem Team mindestens eine Person, die rät. */
export function startFehler(s: DStand): string | null {
  if (!s.spieler.some((p) => p.team && !istBot(p.uid))) return "Mindestens eine Person muss in einem Team mitspielen.";
  for (const t of ["rot", "blau"] as Team[]) {
    const spion = s.spione[t];
    if (!spion || s.spieler.find((p) => p.uid === spion)?.team !== t) return `Team ${TEAM_NAME[t]} braucht jemanden für die Hinweise.`;
    if (!s.spieler.some((p) => p.team === t && p.uid !== spion)) return `Team ${TEAM_NAME[t]} braucht mindestens eine Person zum Raten.`;
  }
  return null;
}

/** Hinweis prüfen: genau ein Wort, keins der Wörter auf dem Tisch und keins, das eins davon enthält oder darin steckt. */
export function hinweisFehler(woerter: string[], offen: (Farbe | null)[], wort: string): string | null {
  const w = wort.normalize("NFC").trim();
  if (!w) return "Bitte ein Wort eingeben.";
  if (/\s/.test(w)) return "Nur ein einziges Wort.";
  if (w.length > 30) return "Höchstens 30 Zeichen.";
  // Nur lateinische Buchstaben (mit Umlauten und Akzenten), Ziffern, Bindestrich: sonst ließe sich „Hаus“ mit kyrillischem а als „Haus“ tarnen
  if (!/^[A-Za-z0-9ÄÖÜäöüßÀ-ÖØ-öø-ÿ'-]+$/.test(w)) return "Nur Buchstaben, Ziffern und Bindestrich, keine Sonderzeichen.";
  const n = normal(w);
  if (n.length < 2) return "Mindestens zwei Buchstaben.";
  // gleich, oder ein Teil davon: ab vier Buchstaben überall, kürzere nur als vorderer oder hinterer Wortteil
  // mit mindestens drei Buchstaben Rest („Kuhstall“, „Milchkuh“ ja; „Reise“, „Preis“ wegen „Eis“ nein)
  // Länge am Original zählen: „Bär“ hat drei Buchstaben, auch wenn es normalisiert „baer“ heißt
  const teil = (lang: string, kurz: string, laenge: number) => laenge >= 4 ? lang.includes(kurz)
    : laenge === 3 && lang.length >= kurz.length + 3 && (lang.startsWith(kurz) || lang.endsWith(kurz));
  for (let i = 0; i < woerter.length; i++) {
    if (offen[i] !== null) continue;
    const x = woerter[i], nx = normal(x);
    if (nx === n) return `„${x}“ liegt noch auf dem Tisch, das zählt nicht.`;
    if (teil(n, nx, x.trim().length)) return `In deinem Hinweis steckt „${x}“, das noch auf dem Tisch liegt.`;
    if (teil(nx, n, w.length)) return `Dein Hinweis steckt in „${x}“, das noch auf dem Tisch liegt.`;
  }
  return null;
}

/** Hält im Verlauf fest, wie der laufende Zug endete. */
const schluss = (s: DStand, wie: "aufgehoert" | "zeit"): DStand => ({ ...s, verlauf: s.verlauf.map((v, i) => (i === s.verlauf.length - 1 ? { ...v, schluss: wie } : v)) });

const naechsterZug = (s: DStand, jetzt: number): DStand => ({ ...s, phase: "hinweis", dran: anderes(s.dran), hinweis: null, uebrig: 0, vorschlag: {}, bis: s.zeit ? jetzt + s.zeit * 1000 : null });

export function dAktion(s: DStand, a: DAktion, von: string, jetzt: number, da: string[]): DStand | null {
  if (!a || typeof a !== "object" || typeof von !== "string") return null;
  const leitung = von === s.host;
  const ich = s.spieler.find((p) => p.uid === von);
  switch (a.a) {
    case "einstellen":
      if (!leitung || s.phase !== "warten") return null;
      return {
        ...s, zeit: [0, 60, 90, 120, 180].includes(Number(a.zeit)) ? Number(a.zeit) : s.zeit, thema: a.thema === "silvester" || a.thema === "klassisch" ? a.thema : s.thema,
        botStufe: a.botStufe === "leicht" || a.botStufe === "mittel" || a.botStufe === "schwer" ? a.botStufe : s.botStufe ?? "mittel",
        woerterWahl: a.woerterWahl === "allgemein" || a.woerterWahl === "gemischt" || a.woerterWahl === "extra" ? a.woerterWahl : s.woerterWahl ?? "allgemein",
      };
    case "bots": {
      // Bots stehen fest in ihrem Team; wer als Bot Hinweise gab und wegfällt, gibt das Amt ab
      if (!leitung || s.phase !== "warten" || (a.team !== "rot" && a.team !== "blau")) return null;
      const n = Number(a.anzahl);
      if (!Number.isInteger(n) || n < 0 || n > MAX_BOTS) return null;
      const bots = { rot: 0, blau: 0, ...s.bots, [a.team]: n };
      const spieler = [...s.spieler.filter((p) => !istBot(p.uid)), ...botSpieler(bots)];
      const spione = { ...s.spione };
      for (const t of ["rot", "blau"] as Team[]) if (spione[t] && !spieler.some((p) => p.uid === spione[t])) spione[t] = null;
      return { ...s, bots, spieler, spione };
    }
    case "team": {
      // Jede Person wählt ihr Team selbst, die Leitung darf alle einteilen
      if (s.phase !== "warten" || (!leitung && a.uid !== von) || istBot(a.uid)) return null;
      if (a.team !== null && a.team !== "rot" && a.team !== "blau") return null;
      if (!s.spieler.some((p) => p.uid === a.uid)) return null;
      const spione = { ...s.spione };
      for (const t of ["rot", "blau"] as Team[]) if (spione[t] === a.uid && a.team !== t) spione[t] = null;
      return { ...s, spione, spieler: s.spieler.map((p) => (p.uid === a.uid ? { ...p, team: a.team } : p)) };
    }
    case "spion": {
      if (s.phase !== "warten" || (a.team !== "rot" && a.team !== "blau")) return null;
      if (a.uid !== null && (!leitung && a.uid !== von)) return null;
      if (a.uid === null && !leitung && s.spione[a.team] !== von) return null;
      if (a.uid !== null && !s.spieler.some((p) => p.uid === a.uid)) return null;
      // Ein Bot gibt nur in seinem eigenen Team Hinweise
      if (istBot(a.uid) && s.spieler.find((p) => p.uid === a.uid)?.team !== a.team) return null;
      const spieler = a.uid ? s.spieler.map((p) => (p.uid === a.uid ? { ...p, team: a.team } : p)) : s.spieler;
      const spione = { ...s.spione, [a.team]: a.uid };
      if (a.uid && spione[anderes(a.team)] === a.uid) spione[anderes(a.team)] = null;
      return { ...s, spieler, spione };
    }
    case "mischen": {
      if (!leitung || s.phase !== "warten") return null;
      // Nur Menschen werden gemischt, Bots bleiben in ihrem Team; Hinweise gibt zuerst ein Mensch, sonst ein Bot
      const leute = s.spieler.filter((p) => !istBot(p.uid)).sort(() => Math.random() - 0.5);
      const spieler = s.spieler.map((p) => (istBot(p.uid) ? p : { ...p, team: (leute.indexOf(p) % 2 === 0 ? "rot" : "blau") as Team }));
      const erste = (t: Team) => leute.find((p) => spieler.find((q) => q.uid === p.uid)?.team === t)?.uid ?? spieler.find((p) => istBot(p.uid) && p.team === t)?.uid ?? null;
      return { ...s, spieler, spione: { rot: erste("rot"), blau: erste("blau") } };
    }
    case "start": {
      if (!leitung || (s.phase !== "warten" && s.phase !== "ende")) return null;
      if (!Array.isArray(a.woerter) || a.woerter.length !== 25 || !a.woerter.every((w) => typeof w === "string")) return null;
      if (a.beginnt !== "rot" && a.beginnt !== "blau") return null;
      const basis = { ...s, spieler: s.spieler.filter((p) => da.includes(p.uid) || p.team) };
      if (startFehler(basis)) return null;
      return {
        ...basis, phase: "hinweis", runde: Number(a.runde) || s.runde + 1, woerter: a.woerter, offen: Array(25).fill(null), aufloesung: null, beginnt: a.beginnt, dran: a.beginnt,
        hinweis: null, uebrig: 0, ausstehend: null, vorschlag: {}, gewinner: null, grund: null, verlauf: [], bis: s.zeit ? jetzt + s.zeit * 1000 : null,
      };
    }
    case "neu":
      if (!leitung) return null;
      return { ...s, phase: "warten", woerter: [], offen: Array(25).fill(null), aufloesung: null, hinweis: null, ausstehend: null, vorschlag: {}, gewinner: null, grund: null, verlauf: [], bis: null };
    case "hinweis":
    case "botHinweis": {
      // Menschen geben ihren Hinweis selbst; für einen Bot trägt die Leitung ein, was die Datenbank ausgerechnet hat
      if (s.phase !== "hinweis") return null;
      if (a.a === "hinweis" ? s.spione[s.dran] !== von : !leitung || !istBot(s.spione[s.dran])) return null;
      const zahl = Number(a.zahl);
      if (typeof a.wort !== "string" || !Number.isInteger(zahl) || zahl < 0 || zahl > 9) return null;
      if (hinweisFehler(s.woerter, s.offen, a.wort)) return null;
      const wort = a.wort.trim();
      return { ...s, phase: "raten", hinweis: { wort, zahl, team: s.dran }, uebrig: zahl === 0 ? 99 : zahl + 1, vorschlag: {},
        verlauf: [...s.verlauf, { team: s.dran, wort, zahl, getippt: [] }], bis: s.zeit ? jetzt + s.zeit * 1000 : null, botBis: jetzt + BOT_PAUSE };
    }
    case "vorschlag": {
      if (s.phase !== "raten" || !ich || ich.team !== s.dran || s.spione[s.dran] === von) return null;
      const v = { ...s.vorschlag };
      if (a.nr === null) delete v[von];
      else if (Number.isInteger(a.nr) && a.nr >= 0 && a.nr < 25 && s.offen[a.nr] === null) v[von] = a.nr;
      else return null;
      return { ...s, vorschlag: v };
    }
    case "tippen": {
      // Wer rät, tippt eine Karte an; aufgedeckt wird, sobald die Leitung die Farbe von der Datenbank hat
      if (s.phase !== "raten" || s.ausstehend !== null || !ich || ich.team !== s.dran || s.spione[s.dran] === von) return null;
      if (!Number.isInteger(a.nr) || a.nr < 0 || a.nr >= 25 || s.offen[a.nr] !== null) return null;
      return { ...s, ausstehend: a.nr };
    }
    case "farbe": {
      // Kommt nur von der Leitung selbst, nach dn_aufdecken
      if (!leitung || s.ausstehend !== a.nr || !["rot", "blau", "neutral", "kater"].includes(a.farbe)) return null;
      const offen = Array.isArray(a.offen) && a.offen.length === 25 ? a.offen.map((f, i) => (i === a.nr ? a.farbe : f)) : s.offen.map((f, i) => (i === a.nr ? a.farbe : f));
      const verlauf = s.verlauf.map((v, i) => (i === s.verlauf.length - 1 ? { ...v, getippt: [...v.getippt, { wort: s.woerter[a.nr], farbe: a.farbe }] } : v));
      const vorschlag = Object.fromEntries(Object.entries(s.vorschlag).filter(([, nr]) => nr !== a.nr));
      let n: DStand = { ...s, offen, verlauf, vorschlag, ausstehend: null };
      if (a.farbe === "kater") {
        const g = anderes(s.dran);
        return { ...n, phase: "ende", gewinner: g, grund: "kater", bis: null, stand: { ...s.stand, [g]: s.stand[g] + 1 } };
      }
      for (const t of ["rot", "blau"] as Team[]) {
        if (gefunden(n, t) >= ziel(n, t)) return { ...n, phase: "ende", gewinner: t, grund: "alle", bis: null, stand: { ...s.stand, [t]: s.stand[t] + 1 } };
      }
      if (a.farbe !== s.dran) return naechsterZug(n, jetzt);
      n = { ...n, uebrig: n.uebrig - 1 };
      return n.uebrig <= 0 ? naechsterZug(n, jetzt) : n;
    }
    case "alleOffen": {
      // Am Ende deckt die Leitung alles auf, damit alle sehen, wo was lag
      if (!leitung || s.phase !== "ende" || !Array.isArray(a.offen) || a.offen.length !== 25) return null;
      if (!a.offen.every((f) => f === null || ["rot", "blau", "neutral", "kater"].includes(f))) return null;
      return { ...s, aufloesung: a.offen.map((f, i) => s.offen[i] ?? f) };
    }
    case "passen":
      if (s.phase !== "raten" || s.ausstehend !== null || !ich || ich.team !== s.dran) return null;
      // Mindestens einmal muss getippt werden
      if (!s.verlauf[s.verlauf.length - 1]?.getippt.length) return null;
      return naechsterZug(schluss(s, "aufgehoert"), jetzt);
  }
  return null;
}

/* ---------- Bots beim Raten ---------- */

export const BOT_PAUSE = 2500;

/** Welche offenen Wörter passen für einen Bot zum Hinweis? Über die Oberbegriffe, sonst über gemeinsame Wortteile. */
export function botKandidaten(s: DStand, begriffe: Record<string, string[]> = BEGRIFFE): number[] {
  if (!s.hinweis) return [];
  const h = normal(s.hinweis.wort);
  const offen = s.woerter.map((w, i) => (s.offen[i] === null ? i : -1)).filter((i) => i >= 0);
  const treffer = new Set<string>();
  for (const [b, liste] of Object.entries(begriffe)) {
    const nb = normal(b);
    if (nb === h || (h.length >= 5 && (nb.includes(h) || h.includes(nb)))) for (const w of liste) treffer.add(normal(w));
  }
  const ueberBegriff = offen.filter((i) => treffer.has(normal(s.woerter[i])));
  if (ueberBegriff.length) return ueberBegriff;
  // Ohne Oberbegriff: Wörter, die im Hinweis stecken oder ihn enthalten (etwa „Seefahrt“ und „See“)
  return offen.filter((i) => { const w = normal(s.woerter[i]); return w.length >= 3 && h.length >= 3 && (h.includes(w) || w.includes(h)); });
}

/** Ein Schritt der Bots, die gerade raten. Mit Menschen im Team schlagen Bots nur vor, sonst tippen sie selbst. */
export function botRaten(s: DStand, jetzt: number, begriffe: Record<string, string[]> = BEGRIFFE, z: () => number = Math.random): DStand | null {
  if (s.phase !== "raten" || s.ausstehend !== null || !s.hinweis || jetzt < (s.botBis ?? 0)) return null;
  const team = s.dran, stufe = s.botStufe ?? "mittel";
  const ratende = s.spieler.filter((p) => p.team === team && p.uid !== s.spione[team]);
  const bots = ratende.filter((p) => istBot(p.uid)), menschen = ratende.filter((p) => !istBot(p.uid));
  if (!bots.length) return null;
  const zug = s.verlauf[s.verlauf.length - 1];
  const treffer = zug?.getippt.filter((g) => g.farbe === team).length ?? 0;
  const offen = s.woerter.map((_, i) => i).filter((i) => s.offen[i] === null);
  // Leichte Bots greifen öfter daneben
  let kand = botKandidaten(s, begriffe);
  if (stufe === "leicht" && z() < 0.3) kand = offen;
  // Vorschläge der Menschen im Team zählen mit
  const weiter = { botBis: jetzt + BOT_PAUSE + Math.floor(z() * jeStufe(stufe, 2500, 1500, 800)) };
  if (menschen.length) {
    // Bots helfen nur mit eigenen Vorschlägen und bleiben dabei, solange die Karte noch passt; aufdecken und aufhören entscheiden die Menschen
    const v = { ...s.vorschlag };
    let neu = false;
    for (const b of bots) {
      const alt = v[b.uid];
      if (alt !== undefined && s.offen[alt] === null && kand.includes(alt)) continue;
      const frei = kand.filter((nr) => !Object.values(v).includes(nr));
      const wahl = frei.length ? frei[Math.floor(z() * frei.length)] : kand.length ? kand[Math.floor(z() * kand.length)] : undefined;
      if (wahl === undefined) { if (alt !== undefined) { delete v[b.uid]; neu = true; } continue; }
      if (alt !== wahl) { v[b.uid] = wahl; neu = true; }
    }
    return neu ? { ...s, vorschlag: v, ...weiter } : null;
  }
  const wahl = kand.length ? kand[Math.floor(z() * kand.length)] : null;
  const genug = s.hinweis.zahl > 0 && treffer >= s.hinweis.zahl;
  if ((genug || wahl === null) && zug?.getippt.length) return { ...naechsterZug(schluss(s, "aufgehoert"), jetzt), ...weiter };
  const nr = wahl ?? offen[Math.floor(z() * offen.length)];
  return nr === undefined ? null : { ...s, ausstehend: nr, ...weiter };
}

/** Takt der Leitung: Warteraum füllen, Namen nachziehen, Uhr ablaufen lassen. */
export function dTakt(s: DStand, jetzt: number, anwesend: Anwesend[], begriffe: Record<string, string[]> = BEGRIFFE, z: () => number = Math.random): DStand | null {
  const leute = mitspieler(anwesend);
  if (s.phase === "warten") {
    // Wer da ist, steht in der Liste; wer geht, fällt raus (samt Rolle als Hinweisgeber)
    const neu: DSpieler[] = [...leute.map((p) => ({ uid: p.uid, name: p.name, team: s.spieler.find((q) => q.uid === p.uid)?.team ?? null })), ...botSpieler(s.bots)];
    const gleich = neu.length === s.spieler.length && neu.every((p, i) => s.spieler[i]?.uid === p.uid && s.spieler[i]?.name === p.name && s.spieler[i]?.team === p.team);
    if (gleich) return null;
    const spione = { rot: neu.some((p) => p.uid === s.spione.rot) ? s.spione.rot : null, blau: neu.some((p) => p.uid === s.spione.blau) ? s.spione.blau : null };
    return { ...s, spieler: neu, spione };
  }
  const umbenannt = s.spieler.some((p) => { const l = leute.find((x) => x.uid === p.uid); return l && l.name !== p.name; });
  const n = umbenannt ? { ...s, spieler: s.spieler.map((p) => ({ ...p, name: leute.find((x) => x.uid === p.uid)?.name ?? p.name })) } : s;
  if ((n.phase === "hinweis" || n.phase === "raten") && n.bis && jetzt > n.bis && n.ausstehend === null) {
    // Zeit um: beim Hinweis verliert das Team den Zug, beim Raten endet er
    return naechsterZug(n.phase === "raten" ? schluss(n, "zeit") : n, jetzt);
  }
  return botRaten(n, jetzt, begriffe, z) ?? (umbenannt ? n : null);
}
