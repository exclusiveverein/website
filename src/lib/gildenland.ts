/**
 * Gildenland: eigenes Kauf-und-Bau-Spiel des Vereins. Würfeln, Orte kaufen, Miete kassieren, Zelte und Hütten bauen,
 * handeln und versteigern. Spiellogik ohne Oberfläche; die Leitung des Raums rechnet, alle anderen schicken Aktionen.
 * Ortsnamen kommen zur Laufzeit aus der Chronik (Datenbank), hier stehen nur allgemeine Vereinsbegriffe.
 */
import { mitspieler, type Anwesend } from "./party-kanal";
import { jeStufe, type Stufe } from "./spielhalle/typen";

export type FeldArt = "start" | "ort" | "anreise" | "werk" | "karte" | "steuer" | "zelle" | "frei" | "inzelle";
export type Feld = { art: FeldArt; name: string; gruppe?: number; preis?: number; haus?: number; betrag?: number };
export type GSpieler = { uid: string; name: string; farbe: number; geld: number; pos: number; zelle: number; freikarten: number; pleite: boolean; aussetzen: boolean };
export type Besitz = { von: string; stufe: number };
export type Handel = { id: string; von: string; an: string; gibFelder: number[]; gibGeld: number; nimmFelder: number[]; nimmGeld: number };
export type GStand = {
  host: string; seq: number; jetzt: number;
  phase: "warten" | "spiel" | "ende";
  felder: Feld[];
  spieler: GSpieler[];
  besitz: Record<number, Besitz>;
  dran: number;
  schritt: "wuerfeln" | "kaufen" | "auktion" | "zahlen" | "fertig";
  wurf: [number, number] | null; paschs: number; nochmal: boolean;
  auktion: { feld: number; hoechst: { uid: string; betrag: number } | null; bis: number } | null;
  schuld: { an: string | null; betrag: number } | null;
  handel: Handel[];
  karte: { text: string; uid: string } | null;
  log: string[];
  stapel: number[];
  bots: number; botStufe: Stufe; minuten: number; startgeld: number; thema: "silvester" | "klassisch";
  /** Runde, in der ein Bot zuletzt einen Handel angeboten hat (damit er nicht nach jeder Ablehnung neu fragt) */
  botAngebot?: Record<string, number>;
  ende: number | null; runde: number;
  /** frühester Zeitpunkt für die nächste Bot-Aktion, damit man mitlesen kann */
  botBis: number;
  /** wer zuletzt etwas getan hat (Spieler, die weg sind, spielt nach einer Weile ein Bot) */
  zugSeit: number;
};
export type GAktion =
  | { a: "einstellen"; minuten?: number; bots?: number; botStufe?: Stufe; startgeld?: number; thema?: GStand["thema"] }
  | { a: "start" } | { a: "neu" } | { a: "abrechnen" }
  | { a: "wuerfeln" } | { a: "kaufen" } | { a: "versteigern" } | { a: "bieten"; betrag: number }
  | { a: "bauen"; feld: number } | { a: "abreissen"; feld: number } | { a: "verkaufen"; feld: number }
  | { a: "zahlen" } | { a: "aufgeben" } | { a: "zugEnde" } | { a: "zelleZahlen" } | { a: "zelleKarte" }
  | { a: "handel"; an: string; gibFelder: number[]; gibGeld: number; nimmFelder: number[]; nimmGeld: number }
  | { a: "handelAntwort"; id: string; ja: boolean } | { a: "handelZurueck"; id: string };

export const START_BONUS = 200, ZELLE_PREIS = 50, ZELLE_FELD = 8;
/** „Ohne Zeit“ endet trotzdem nach drei Stunden: reine Bot-Partien können sonst ewig laufen, wenn keiner eine Farbe komplett bekommt. */
export const OHNE_ZEIT_MAX = 180;
export const WAEHRUNG = "Gulden";
export const istBot = (uid: string) => uid.startsWith("bot-");
export const FARBEN = ["#e30009", "#ffffff", "#ffd23f", "#4da3ff", "#3ddc84", "#ff8ad8", "#ff9f43", "#b18cff"] as const;
export const GRUPPEN_FARBEN = ["#8c1d18", "#e30009", "#ff8a65", "#ffd23f", "#3ddc84", "#4da3ff", "#f2f2f2"] as const;
export const ANREISE = ["Bus", "Zug", "Fahrgemeinschaft", "Bollerwagen"];
export const WERKE = ["Zapfanlage", "Grill"];
/** Füllt Ortsfelder auf, wenn die Chronik zu wenig Orte hat. */
export const ERSATZ_ORTE = ["Zeltwiese", "Grillplatz", "Badesee", "Hüttenkeller", "Flunkyball-Wiese", "Beerpong-Halle", "Bierwanderweg", "Lagerplatz", "Waldhütte", "Seeufer", "Dorfkneipe", "Festwiese", "Bergwiese", "Bootssteg", "Getränkemarkt", "Sanitärhaus", "Kiosk"];

/** Aufbau: 32 Felder, Ecken 0, 8, 16, 24. "O" = Ort (Gruppe, Preis, Zeltpreis). */
type Vorlage = ["O", number, number, number] | ["A"] | ["W"] | ["K"] | ["S", number] | ["start"] | ["zelle"] | ["frei"] | ["inzelle"];
const VORLAGE: Vorlage[] = [
  ["start"], ["O", 0, 60, 50], ["K"], ["O", 0, 70, 50], ["S", 100], ["A"], ["O", 1, 100, 50], ["O", 1, 120, 50],
  ["zelle"], ["O", 2, 140, 100], ["W"], ["O", 2, 140, 100], ["O", 2, 160, 100], ["A"], ["O", 3, 180, 100], ["K"],
  ["frei"], ["O", 3, 180, 100], ["O", 3, 200, 100], ["K"], ["O", 4, 220, 150], ["A"], ["O", 4, 220, 150], ["O", 4, 240, 150],
  ["inzelle"], ["O", 5, 260, 150], ["O", 5, 280, 150], ["W"], ["A"], ["K"], ["O", 6, 350, 200], ["O", 6, 400, 200],
];
export const ORT_ANZAHL = VORLAGE.filter((v) => v[0] === "O").length;

/** Orte aus der Chronik: am häufigsten besucht = am teuersten. Die Chronik kommt aus der Datenbank. */
export function orteAusChronik(chronik: { orte: string[]; jahr: number }[]): string[] {
  const zaehl = new Map<string, { n: number; erst: number }>();
  for (const j of chronik) for (const o of j.orte ?? []) {
    const name = o.trim();
    if (!name) continue;
    const z = zaehl.get(name);
    zaehl.set(name, z ? { n: z.n + 1, erst: Math.min(z.erst, j.jahr) } : { n: 1, erst: j.jahr });
  }
  const liste = [...zaehl.entries()].sort((a, b) => b[1].n - a[1].n || a[1].erst - b[1].erst).map(([o]) => o).slice(0, ORT_ANZAHL);
  for (const e of ERSATZ_ORTE) if (liste.length < ORT_ANZAHL && !liste.includes(e)) liste.push(e);
  return liste.reverse();
}

export function brett(orte: string[]): Feld[] {
  let o = 0, a = 0, w = 0;
  return VORLAGE.map((v): Feld => {
    switch (v[0]) {
      case "O": return { art: "ort", name: orte[o++] ?? ERSATZ_ORTE[o], gruppe: v[1], preis: v[2], haus: v[3] };
      case "A": return { art: "anreise", name: ANREISE[a++], preis: 200 };
      case "W": return { art: "werk", name: WERKE[w++], preis: 150 };
      case "K": return { art: "karte", name: "Gerücht" };
      case "S": return { art: "steuer", name: "Vereinsbeitrag", betrag: v[1] };
      case "start": return { art: "start", name: "Start" };
      case "zelle": return { art: "zelle", name: "Ausnüchterungszelle" };
      case "frei": return { art: "frei", name: "Lagerfeuer" };
      case "inzelle": return { art: "inzelle", name: "Ab in die Zelle" };
    }
  });
}

/** Miete eines Orts je Stufe: 0 = unbebaut, 1–4 Zelte, 5 = Hütte. */
const FAKTOR = [1, 5, 14, 35, 45, 55];
export const grundmiete = (preis: number) => Math.max(2, Math.round(preis / 12));
export const ortMiete = (preis: number, stufe: number) => grundmiete(preis) * FAKTOR[stufe];

type Karte = { text: string; tun: (s: GStand, i: number, z: () => number) => GStand };
export const KARTEN: Karte[] = [
  { text: "Flunkyball gewonnen. Du bekommst 100.", tun: (s, i) => geldAn(s, i, 100) },
  { text: "Die Getränkekasse stimmt nicht. Zahle 50.", tun: (s, i) => zahlen(s, i, null, 50) },
  { text: "Geburtstagsrunde: Alle geben dir je 20.", tun: (s, i) => alleGeben(s, i, 20) },
  { text: "Du gibst eine Runde aus. Zahle jedem 20.", tun: (s, i) => anAlle(s, i, 20) },
  { text: "Bollerwagen-Panne. Zurück zum Start, du bekommst die 200.", tun: (s, i, z) => ziehenNach(s, i, 0, z) },
  { text: "Zu laut am Lagerfeuer. Ab in die Zelle, ohne über Start.", tun: (s, i) => inDieZelle(s, i) },
  { text: "Freikarte aus der Zelle. Behalte sie, bis du sie brauchst.", tun: (s, i) => mitSpieler(s, i, (p) => ({ ...p, freikarten: p.freikarten + 1 })) },
  { text: "Pfandflaschen zurückgebracht. Du bekommst 50.", tun: (s, i) => geldAn(s, i, 50) },
  { text: "Beerpong-Turnier gewonnen. Du bekommst 150.", tun: (s, i) => geldAn(s, i, 150) },
  { text: "Drei Felder zurück, du hast deine Jacke vergessen.", tun: (s, i, z) => ziehenNach(s, i, (s.spieler[i].pos + s.felder.length - 3) % s.felder.length, z, false) },
  { text: "Der Vorstand prüft die Zelte: 25 je Zelt, 100 je Hütte.", tun: (s, i) => zahlen(s, i, null, gebaeudeKosten(s, s.spieler[i].uid, 25, 100)) },
  { text: "Kater am Morgen. Du setzt eine Runde aus.", tun: (s, i) => mitSpieler(s, i, (p) => ({ ...p, aussetzen: true })) },
  { text: "Ab zum Lagerfeuer, vorwärts. Kommst du dabei über Start, gibt es 200.", tun: (s, i, z) => ziehenNach(s, i, 16, z) },
  { text: "Nimm die nächste Anreise.", tun: (s, i, z) => ziehenNach(s, i, naechstes(s, s.spieler[i].pos, "anreise"), z) },
  { text: "Ausflug zum teuersten Ort.", tun: (s, i, z) => ziehenNach(s, i, s.felder.length - 1, z) },
  { text: "Vereinsbeitrag zurück, du hast doppelt gezahlt. Du bekommst 100.", tun: (s, i) => geldAn(s, i, 100) },
];
const FREIKARTE = 6;

/* ---------- kleine Helfer ---------- */
const mischen = <T,>(l: T[], z: () => number) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(z() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mitSpieler = (s: GStand, i: number, f: (p: GSpieler) => GSpieler): GStand => ({ ...s, spieler: s.spieler.map((p, j) => (j === i ? f(p) : p)) });
const notiz = (s: GStand, t: string): GStand => ({ ...s, log: [...s.log, t].slice(-40) });
const idx = (s: GStand, uid: string) => s.spieler.findIndex((p) => p.uid === uid);
const geldAn = (s: GStand, i: number, b: number) => mitSpieler(s, i, (p) => ({ ...p, geld: p.geld + b }));
export const besitzVon = (s: GStand, uid: string) => Object.entries(s.besitz).filter(([, b]) => b.von === uid).map(([f]) => Number(f));
const naechstes = (s: GStand, ab: number, art: FeldArt) => { for (let k = 1; k <= s.felder.length; k++) { const f = (ab + k) % s.felder.length; if (s.felder[f].art === art) return f; } return ab; };
export const gruppeFelder = (s: GStand, g: number) => s.felder.map((f, i) => (f.art === "ort" && f.gruppe === g ? i : -1)).filter((i) => i >= 0);
export const gruppeKomplett = (s: GStand, uid: string, g: number) => gruppeFelder(s, g).every((f) => s.besitz[f]?.von === uid);
const gruppeBebaut = (s: GStand, g: number) => gruppeFelder(s, g).some((f) => (s.besitz[f]?.stufe ?? 0) > 0);
export const bebautImUmfeld = (s: GStand, feld: number) => { const f = s.felder[feld]; return f.art === "ort" && gruppeBebaut(s, f.gruppe!); };
const gebaeudeKosten = (s: GStand, uid: string, zelt: number, huette: number) =>
  besitzVon(s, uid).reduce((a, f) => { const st = s.besitz[f].stufe; return a + (st === 5 ? huette : st * zelt); }, 0);
export const vermoegen = (s: GStand, uid: string) => {
  const p = s.spieler[idx(s, uid)];
  if (!p || p.pleite) return 0;
  return p.geld + besitzVon(s, uid).reduce((a, f) => a + (s.felder[f].preis ?? 0) + s.besitz[f].stufe * (s.felder[f].haus ?? 0), 0);
};

/** Miete, die beim Betreten fällig wird. */
export function miete(s: GStand, feld: number, augen: number): number {
  const f = s.felder[feld], b = s.besitz[feld];
  if (!b) return 0;
  if (f.art === "ort") return b.stufe === 0 && gruppeKomplett(s, b.von, f.gruppe!) ? grundmiete(f.preis!) * 2 : ortMiete(f.preis!, b.stufe);
  if (f.art === "anreise") { const n = besitzVon(s, b.von).filter((x) => s.felder[x].art === "anreise").length; return [0, 25, 50, 100, 200][n]; }
  if (f.art === "werk") { const n = besitzVon(s, b.von).filter((x) => s.felder[x].art === "werk").length; return augen * (n >= 2 ? 10 : 4); }
  return 0;
}

/* ---------- Geld, Schulden, Pleite ---------- */
/** Zahlung des Spielers i. Reicht das Geld nicht und ist er dran, entsteht eine Schuld, die er erst begleichen muss. */
function zahlen(s: GStand, i: number, an: string | null, betrag: number): GStand {
  if (betrag <= 0) return s;
  const p = s.spieler[i];
  if (p.geld >= betrag) {
    let n = geldAn(s, i, -betrag);
    if (an) n = geldAn(n, idx(n, an), betrag);
    return n;
  }
  if (i === s.dran) return { ...s, schuld: { an, betrag }, schritt: "zahlen" };
  // Wer nicht dran ist, gibt, was er hat
  let n = geldAn(s, i, -p.geld);
  if (an) n = geldAn(n, idx(n, an), p.geld);
  return n;
}
const alleGeben = (s: GStand, i: number, b: number) => s.spieler.reduce((n, p, j) => (j === i || p.pleite ? n : zahlen(n, j, s.spieler[i].uid, b)), s);
function anAlle(s: GStand, i: number, b: number): GStand {
  const andere = s.spieler.filter((p, j) => j !== i && !p.pleite);
  const summe = b * andere.length;
  if (s.spieler[i].geld < summe) return zahlen(s, i, null, summe); // Schuld an die Bank, die Runde fällt dann aus
  return andere.reduce((n, p) => zahlen(n, i, p.uid, b), s);
}

function pleite(s: GStand, i: number, an: string | null): GStand {
  const p = s.spieler[i];
  let n = s;
  const felder = besitzVon(n, p.uid);
  const erloes = felder.reduce((a, f) => a + Math.floor((n.besitz[f].stufe * (n.felder[f].haus ?? 0)) / 2), 0);
  const besitz = { ...n.besitz };
  for (const f of felder) { if (an) besitz[f] = { von: an, stufe: 0 }; else delete besitz[f]; }
  n = { ...n, besitz };
  if (an) { const j = idx(n, an); n = mitSpieler(n, j, (q) => ({ ...q, geld: q.geld + p.geld + erloes, freikarten: q.freikarten + p.freikarten })); }
  else if (p.freikarten) n = { ...n, stapel: [...n.stapel, ...Array<number>(p.freikarten).fill(FREIKARTE)] };
  n = mitSpieler(n, i, (q) => ({ ...q, geld: 0, pleite: true, freikarten: 0, zelle: 0 }));
  // Wer pleite ist, kann weder eine Versteigerung gewinnen noch Geld bekommen
  if (n.auktion?.hoechst?.uid === p.uid) n = { ...n, auktion: { ...n.auktion, hoechst: null } };
  if (n.schuld?.an === p.uid) n = { ...n, schuld: { ...n.schuld, an: null } };
  n = { ...n, handel: n.handel.filter((h) => h.von !== p.uid && h.an !== p.uid) };
  n = notiz(n, `${p.name} ist pleite${an ? `, alles geht an ${n.spieler[idx(n, an)].name}` : ""}.`);
  if (n.spieler.filter((q) => !q.pleite).length <= 1) return beenden(n);
  if (i === n.dran) return naechster({ ...n, schuld: null }, n.jetzt);
  return n;
}

function beenden(s: GStand): GStand {
  const rang = [...s.spieler].filter((p) => !p.pleite).sort((a, b) => vermoegen(s, b.uid) - vermoegen(s, a.uid));
  return notiz({ ...s, phase: "ende", auktion: null, schuld: null, handel: [] }, rang[0] ? `${rang[0].name} gewinnt mit einem Vermögen von ${vermoegen(s, rang[0].uid)} ${WAEHRUNG}.` : "Spiel vorbei.");
}

/* ---------- Ziehen und Landen ---------- */
function inDieZelle(s: GStand, i: number): GStand {
  const n = mitSpieler(s, i, (p) => ({ ...p, pos: ZELLE_FELD, zelle: 1 }));
  return notiz({ ...n, nochmal: false, paschs: 0 }, `${s.spieler[i].name} muss in die Ausnüchterungszelle.`);
}

function ziehenNach(s: GStand, i: number, ziel: number, z: () => number, vorwaerts = true): GStand {
  const p = s.spieler[i];
  let n = s;
  if (vorwaerts && ziel < p.pos) n = notiz(geldAn(n, i, START_BONUS), ziel === 0 ? `${p.name} kommt auf Start und bekommt ${START_BONUS}.` : `${p.name} kommt über Start und bekommt ${START_BONUS}.`);
  n = mitSpieler(n, i, (q) => ({ ...q, pos: ziel }));
  return landen(n, i, (n.wurf?.[0] ?? 0) + (n.wurf?.[1] ?? 0), z, true);
}

const nachFeld = (s: GStand): GStand => (s.schritt === "zahlen" || s.schritt === "kaufen" || s.schritt === "auktion" ? s : { ...s, schritt: s.nochmal ? "wuerfeln" : "fertig" });

function landen(s: GStand, i: number, augen: number, z: () => number, karteSchon = false): GStand {
  const p = s.spieler[i], f = s.felder[p.pos];
  if (f.art === "start" && s.log[s.log.length - 1]?.includes("kommt auf Start")) return nachFeld(s); // steht schon da
  let n = notiz(s, f.art === "zelle" ? `${p.name} landet auf der ${f.name}, nur zu Besuch.` : `${p.name} landet auf ${f.name}.`);
  switch (f.art) {
    case "ort": case "anreise": case "werk": {
      const b = n.besitz[p.pos];
      if (!b) return { ...n, schritt: "kaufen" };
      if (b.von === p.uid) return nachFeld(n);
      const m = miete(n, p.pos, augen), wem = n.spieler[idx(n, b.von)];
      n = notiz(n, p.geld >= m ? `${p.name} zahlt ${m} Miete an ${wem.name}.` : `${p.name} muss ${m} Miete an ${wem.name} zahlen, hat aber nur ${p.geld}.`);
      return nachFeld(zahlen(n, i, b.von, m));
    }
    case "karte": {
      if (karteSchon && n.karte?.uid === p.uid && n.karte.text) { /* Karte führt nicht zu weiterer Karte */ }
      const nr = n.stapel[0];
      const stapel = nr === FREIKARTE ? n.stapel.slice(1) : [...n.stapel.slice(1), nr];
      const k = KARTEN[nr];
      n = notiz({ ...n, stapel, karte: { text: k.text, uid: p.uid } }, `${p.name} hört ein Gerücht: ${k.text}`);
      n = k.tun(n, i, z);
      return nachFeld(n);
    }
    case "steuer": return nachFeld(zahlen(notiz(n, `${p.name} zahlt ${f.betrag} Vereinsbeitrag.`), i, null, f.betrag!));
    case "inzelle": return nachFeld(inDieZelle(n, i));
    default: return nachFeld(n);
  }
}

function wuerfeln(s: GStand, jetzt: number, z: () => number): GStand {
  const i = s.dran, p = s.spieler[i];
  const w: [number, number] = [1 + Math.floor(z() * 6), 1 + Math.floor(z() * 6)];
  const augen = w[0] + w[1], pasch = w[0] === w[1];
  let n = notiz({ ...s, wurf: w, karte: null, zugSeit: jetzt }, `${p.name} würfelt ${w[0]} und ${w[1]}${pasch ? ", Pasch" : ""}.`);
  if (p.zelle > 0) {
    if (pasch) {
      n = notiz(mitSpieler(n, i, (q) => ({ ...q, zelle: 0 })), `${p.name} kommt mit dem Pasch aus der Zelle.`);
      n = { ...n, nochmal: false };
    } else if (p.zelle >= 3) {
      n = notiz(mitSpieler(n, i, (q) => ({ ...q, zelle: 0 })), `${p.name} zahlt ${ZELLE_PREIS} und kommt aus der Zelle.`);
      n = zahlen({ ...n, nochmal: false }, i, null, ZELLE_PREIS);
      if (n.schritt === "zahlen") return n; // erst zahlen, dann geht es mit dem Wurf weiter
    } else {
      return { ...mitSpieler(n, i, (q) => ({ ...q, zelle: q.zelle + 1 })), schritt: "fertig", nochmal: false };
    }
  } else if (pasch) {
    const paschs = n.paschs + 1;
    if (paschs >= 3) return { ...inDieZelle(n, i), schritt: "fertig" };
    n = { ...n, paschs, nochmal: true };
  } else n = { ...n, nochmal: false };
  return ziehenNach(n, i, (n.spieler[i].pos + augen) % n.felder.length, z);
}

function naechster(s: GStand, jetzt: number): GStand {
  let n: GStand = { ...s, wurf: null, paschs: 0, nochmal: false, schuld: null, auktion: null, karte: null, schritt: "wuerfeln", zugSeit: jetzt };
  const anz = n.spieler.length;
  let j = n.dran, runde = n.runde;
  for (let k = 0; k < anz * 2; k++) {
    j = (j + 1) % anz;
    if (j === 0) runde++;
    if (n.ende && jetzt >= n.ende && j === 0) return beenden({ ...n, runde });
    const p = n.spieler[j];
    if (p.pleite) continue;
    if (p.aussetzen) { n = notiz(mitSpieler(n, j, (q) => ({ ...q, aussetzen: false })), `${p.name} setzt diese Runde aus.`); continue; }
    break;
  }
  return { ...n, dran: j, runde };
}

/* ---------- Aktionen ---------- */
const kannGeben = (s: GStand, uid: string, felder: number[]) => felder.every((f) => s.besitz[f]?.von === uid && !bebautImUmfeld(s, f));

function handelAusfuehren(s: GStand, h: Handel): GStand | null {
  const a = idx(s, h.von), b = idx(s, h.an);
  if (a < 0 || b < 0 || s.spieler[a].pleite || s.spieler[b].pleite) return null;
  if (!kannGeben(s, h.von, h.gibFelder) || !kannGeben(s, h.an, h.nimmFelder)) return null;
  if (s.spieler[a].geld < h.gibGeld || s.spieler[b].geld < h.nimmGeld) return null;
  const besitz = { ...s.besitz };
  for (const f of h.gibFelder) besitz[f] = { von: h.an, stufe: 0 };
  for (const f of h.nimmFelder) besitz[f] = { von: h.von, stufe: 0 };
  let n = { ...s, besitz };
  n = geldAn(n, a, h.nimmGeld - h.gibGeld);
  n = geldAn(n, b, h.gibGeld - h.nimmGeld);
  const teile = (fs: number[], g: number) => [...fs.map((f) => s.felder[f].name), ...(g ? [`${g} ${WAEHRUNG}`] : [])].join(", ") || "nichts";
  return notiz(n, `Handel: ${s.spieler[a].name} gibt ${teile(h.gibFelder, h.gibGeld)} und bekommt ${teile(h.nimmFelder, h.nimmGeld)} von ${s.spieler[b].name}.`);
}

export function kannBauen(s: GStand, uid: string, feld: number): boolean {
  const f = s.felder[feld], b = s.besitz[feld], p = s.spieler[idx(s, uid)];
  if (!p || f.art !== "ort" || b?.von !== uid || b.stufe >= 5 || !gruppeKomplett(s, uid, f.gruppe!)) return false;
  const min = Math.min(...gruppeFelder(s, f.gruppe!).map((x) => s.besitz[x].stufe));
  return b.stufe === min && p.geld >= f.haus!;
}
export function kannAbreissen(s: GStand, uid: string, feld: number): boolean {
  const f = s.felder[feld], b = s.besitz[feld];
  if (f.art !== "ort" || b?.von !== uid || b.stufe === 0) return false;
  return b.stufe === Math.max(...gruppeFelder(s, f.gruppe!).map((x) => s.besitz[x]?.stufe ?? 0));
}
export const kannVerkaufen = (s: GStand, uid: string, feld: number) => s.besitz[feld]?.von === uid && !bebautImUmfeld(s, feld);

/** Aktionen kommen über den Kanal von anderen Geräten: nur echte Zahlen und gültige Feldnummern annehmen. */
const zahl = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const feldNr = (s: GStand, x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < s.felder.length;
const feldListe = (s: GStand, x: unknown): x is number[] => Array.isArray(x) && x.length <= s.felder.length && x.every((f) => feldNr(s, f)) && new Set(x).size === x.length;

/** Angebote, die nach einer Änderung (Handel, Pleite, Bauen, Verkauf, Versteigerung) nicht mehr aufgehen, fallen mit Hinweis weg. */
function angeboteAufraeumen(s: GStand | null): GStand | null {
  if (!s || !s.handel.length) return s;
  const name = (u: string) => s.spieler[idx(s, u)]?.name ?? "?";
  const geht = (h: Handel) => {
    const a = s.spieler[idx(s, h.von)], b = s.spieler[idx(s, h.an)];
    return !!a && !!b && !a.pleite && !b.pleite && kannGeben(s, h.von, h.gibFelder) && kannGeben(s, h.an, h.nimmFelder);
  };
  const weg = s.handel.filter((h) => !geht(h));
  if (!weg.length) return s;
  return weg.reduce((n, h) => notiz(n, `Das Angebot von ${name(h.von)} an ${name(h.an)} verfällt, weil sich der Besitz geändert hat.`), { ...s, handel: s.handel.filter(geht) });
}

export function gAktion(s: GStand, a: GAktion, von: string, jetzt: number, da: string[], z: () => number = Math.random): GStand | null {
  return angeboteAufraeumen(aktionAusfuehren(s, a, von, jetzt, da, z));
}

function aktionAusfuehren(s: GStand, a: GAktion, von: string, jetzt: number, da: string[], z: () => number): GStand | null {
  if (!a || typeof a !== "object" || typeof von !== "string") return null;
  const leitung = von === s.host, i = idx(s, von), ich = s.spieler[i], dran = s.phase === "spiel" && i === s.dran && !!ich && !ich.pleite;
  const n0 = { ...s, jetzt };
  switch (a.a) {
    case "einstellen":
      if (!leitung || s.phase !== "warten") return null;
      return {
        ...s, minuten: zahl(a.minuten) ? Math.min(240, Math.max(0, Math.round(a.minuten))) : s.minuten,
        thema: a.thema === "silvester" || a.thema === "klassisch" ? a.thema : s.thema,
        bots: zahl(a.bots) ? Math.min(5, Math.max(0, Math.round(a.bots))) : s.bots,
        botStufe: a.botStufe === "leicht" || a.botStufe === "mittel" || a.botStufe === "schwer" ? a.botStufe : s.botStufe ?? "mittel",
        startgeld: zahl(a.startgeld) && a.startgeld ? Math.min(3000, Math.max(500, Math.round(a.startgeld))) : s.startgeld,
      };
    case "start": {
      if (!leitung || (s.phase !== "warten" && s.phase !== "ende")) return null;
      const menschen = s.spieler.filter((p) => !istBot(p.uid) && da.includes(p.uid));
      if (!menschen.length || menschen.length + s.bots < 2) return null;
      const bots = Array.from({ length: s.bots }, (_, k) => ({ uid: `bot-${k + 1}`, name: `Bot ${k + 1}` }));
      const alle = mischen([...menschen.map((p) => ({ uid: p.uid, name: p.name })), ...bots], z).slice(0, 8);
      const spieler = alle.map((p, k): GSpieler => ({ ...p, farbe: k, geld: s.startgeld, pos: 0, zelle: 0, freikarten: 0, pleite: false, aussetzen: false }));
      const st: GStand = {
        ...s, phase: "spiel", spieler, besitz: {}, dran: 0, schritt: "wuerfeln", wurf: null, paschs: 0, nochmal: false, auktion: null, schuld: null, handel: [], karte: null,
        log: [], stapel: mischen(KARTEN.map((_, k) => k), z), ende: jetzt + (s.minuten || OHNE_ZEIT_MAX) * 60000, runde: 1, botBis: jetzt + 1500, zugSeit: jetzt,
      };
      return notiz(st, `Los geht's. ${spieler[0].name} fängt an.`);
    }
    case "abrechnen":
      if (!leitung || s.phase !== "spiel") return null;
      return beenden(n0);
    case "neu":
      if (!leitung) return null;
      return { ...s, phase: "warten", spieler: s.spieler.filter((p) => !istBot(p.uid)), besitz: {}, auktion: null, schuld: null, handel: [], log: [], ende: null };
    case "wuerfeln":
      if (!dran || s.schritt !== "wuerfeln") return null;
      return wuerfeln(n0, jetzt, z);
    case "zelleZahlen":
      if (!dran || s.schritt !== "wuerfeln" || ich.zelle === 0 || ich.geld < ZELLE_PREIS) return null;
      return notiz(mitSpieler(geldAn(n0, i, -ZELLE_PREIS), i, (p) => ({ ...p, zelle: 0 })), `${ich.name} zahlt ${ZELLE_PREIS} und ist frei.`);
    case "zelleKarte":
      if (!dran || s.schritt !== "wuerfeln" || ich.zelle === 0 || ich.freikarten < 1) return null;
      return notiz({ ...mitSpieler(n0, i, (p) => ({ ...p, zelle: 0, freikarten: p.freikarten - 1 })), stapel: [...s.stapel, FREIKARTE] }, `${ich.name} nimmt die Freikarte und ist frei.`);
    case "kaufen": {
      const f = s.felder[ich?.pos ?? 0];
      if (!dran || s.schritt !== "kaufen" || ich.geld < f.preis!) return null;
      const n = notiz({ ...geldAn(n0, i, -f.preis!), besitz: { ...s.besitz, [ich.pos]: { von: von, stufe: 0 } } }, `${ich.name} kauft ${f.name} für ${f.preis}.`);
      return { ...n, schritt: n.nochmal ? "wuerfeln" : "fertig", zugSeit: jetzt };
    }
    case "versteigern":
      if (!dran || s.schritt !== "kaufen") return null;
      return notiz({ ...n0, schritt: "auktion", auktion: { feld: ich.pos, hoechst: null, bis: jetzt + 15000 } }, `${s.felder[ich.pos].name} wird versteigert.`);
    case "bieten": {
      const au = s.auktion;
      if (s.schritt !== "auktion" || !au || !ich || ich.pleite || !zahl(a.betrag)) return null;
      const min = (au.hoechst?.betrag ?? 0) + (au.hoechst ? 10 : 10);
      if (a.betrag < min || a.betrag > ich.geld || au.hoechst?.uid === von) return null;
      return notiz({ ...n0, auktion: { ...au, hoechst: { uid: von, betrag: Math.round(a.betrag) }, bis: Math.max(au.bis, jetzt + 6000) } }, `${ich.name} bietet ${Math.round(a.betrag)}.`);
    }
    case "bauen": {
      if (!ich || s.phase !== "spiel" || !feldNr(s, a.feld) || !kannBauen(s, von, a.feld)) return null;
      if (!(dran && (s.schritt === "wuerfeln" || s.schritt === "fertig"))) return null;
      const f = s.felder[a.feld], st = s.besitz[a.feld].stufe + 1;
      return notiz({ ...geldAn(n0, i, -f.haus!), besitz: { ...s.besitz, [a.feld]: { von, stufe: st } } }, `${ich.name} baut ${st === 5 ? "eine Hütte" : "ein Zelt"} auf ${f.name}.`);
    }
    case "abreissen": {
      if (!ich || s.phase !== "spiel" || !feldNr(s, a.feld) || !kannAbreissen(s, von, a.feld)) return null;
      const f = s.felder[a.feld], st = s.besitz[a.feld].stufe;
      return notiz({ ...geldAn(n0, i, Math.floor(f.haus! / 2)), besitz: { ...s.besitz, [a.feld]: { von, stufe: st - 1 } } }, `${ich.name} baut auf ${f.name} ab.`);
    }
    case "verkaufen": {
      if (!ich || s.phase !== "spiel" || !feldNr(s, a.feld) || !kannVerkaufen(s, von, a.feld)) return null;
      const f = s.felder[a.feld], besitz = { ...s.besitz };
      delete besitz[a.feld];
      const handel = s.handel.filter((h) => !h.gibFelder.includes(a.feld) && !h.nimmFelder.includes(a.feld));
      return notiz({ ...geldAn(n0, i, Math.floor(f.preis! / 2)), besitz, handel }, `${ich.name} verkauft ${f.name} an die Bank.`);
    }
    case "zahlen": {
      if (!dran || s.schritt !== "zahlen" || !s.schuld || ich.geld < s.schuld.betrag) return null;
      let n = geldAn(n0, i, -s.schuld.betrag);
      if (s.schuld.an) n = geldAn(n, idx(n, s.schuld.an), s.schuld.betrag);
      n = notiz({ ...n, schuld: null, schritt: "fertig" }, `${ich.name} hat bezahlt.`);
      return { ...n, schritt: n.nochmal ? "wuerfeln" : "fertig" };
    }
    case "aufgeben":
      if (!ich || ich.pleite || s.phase !== "spiel") return null;
      return pleite(n0, i, dran && s.schuld ? s.schuld.an : null);
    case "zugEnde":
      if (!dran || s.schritt !== "fertig") return null;
      return naechster(n0, jetzt);
    case "handel": {
      if (!ich || ich.pleite || s.phase !== "spiel" || typeof a.an !== "string" || a.an === von) return null;
      if (!feldListe(s, a.gibFelder) || !feldListe(s, a.nimmFelder) || !zahl(a.gibGeld) || !zahl(a.nimmGeld)) return null;
      const b = idx(s, a.an);
      if (b < 0 || s.spieler[b].pleite) return null;
      if (!kannGeben(s, von, a.gibFelder) || !kannGeben(s, a.an, a.nimmFelder)) return null;
      if (a.gibGeld < 0 || a.nimmGeld < 0 || a.gibGeld > ich.geld) return null;
      if (!a.gibFelder.length && !a.nimmFelder.length) return null;
      if (s.handel.filter((h) => h.von === von).length >= 3) return null;
      const h: Handel = { id: Math.floor(z() * 1e9).toString(36), von, an: a.an, gibFelder: a.gibFelder, gibGeld: Math.round(a.gibGeld), nimmFelder: a.nimmFelder, nimmGeld: Math.round(a.nimmGeld) };
      return notiz({ ...n0, handel: [...s.handel, h] }, `${ich.name} bietet ${s.spieler[b].name} einen Handel an.`);
    }
    case "handelAntwort": {
      const h = s.handel.find((x) => x.id === a.id);
      if (!h || h.an !== von || typeof a.ja !== "boolean") return null;
      const rest = { ...n0, handel: s.handel.filter((x) => x.id !== a.id) };
      if (!a.ja) return notiz(rest, `${ich.name} lehnt den Handel ab.`);
      return handelAusfuehren(rest, h) ?? notiz(rest, `Der Handel zwischen ${s.spieler[idx(s, h.von)]?.name} und ${ich.name} geht nicht mehr auf, weil sich Besitz oder Geld geändert haben.`);
    }
    case "handelZurueck": {
      const h = s.handel.find((x) => x.id === a.id);
      if (!h || h.von !== von) return null;
      return notiz({ ...n0, handel: s.handel.filter((x) => x.id !== a.id) }, `${ich?.name} zieht das Angebot an ${s.spieler[idx(s, h.an)]?.name} zurück.`);
    }
  }
}

/* ---------- Bots ---------- */
/** Wert eines Felds für jemanden: mehr, wenn es eine Gruppe vervollständigt oder dazu beiträgt. */
function feldWert(s: GStand, uid: string, feld: number, ohne: number[] = []): number {
  const f = s.felder[feld];
  if (f.art !== "ort") return f.preis! * 1.1;
  const g = gruppeFelder(s, f.gruppe!), meine = g.filter((x) => x === feld || (s.besitz[x]?.von === uid && !ohne.includes(x))).length;
  return f.preis! * (meine === g.length ? 2.2 : meine > 1 ? 1.4 : 1);
}

/** Eine Bot-Entscheidung für den Spieler uid, oder null, wenn er gerade nichts tun muss. */
export function botZug(s: GStand, uid: string, z: () => number = Math.random): GAktion | null {
  const i = idx(s, uid), p = s.spieler[i];
  // Stärke: leicht lässt Felder liegen, baut höchstens zwei Zelte und nimmt fast jeden Handel an;
  // mittel tauscht ab und zu Felder, die beiden eine Farbe komplett machen; schwer kauft und baut mutig, rechnet die Reserve nach den Mieten und kauft fehlende Felder gezielt zu
  const st = s.botStufe ?? "mittel";
  // Reserve richtet sich nach der höchsten Miete, die auf dem Brett droht (schwere Bots rechnen genauer und behalten so viel wie nötig)
  const gefahr = Math.max(0, ...Object.keys(s.besitz).map(Number).filter((f) => s.besitz[f].von !== uid).map((f) => miete(s, f, 8)));
  const RESERVE = Math.max(jeStufe(st, 350, 150, 60), gefahr * jeStufe(st, 0.3, 0.5, 0.9));
  const BAU_RESERVE = Math.max(jeStufe(st, 600, 200, 100), gefahr * jeStufe(st, 0.5, 0.7, 1.0));
  const HANDEL = jeStufe(st, 1.0, 1.15, 1.3);
  // Höchstgebot in Versteigerungen als Anteil vom Listenpreis: über Preis nur, wenn es eine Farbe komplett macht
  // Sperre: würde das Feld einer anderen Person eine Farbe komplett machen?
  const sperrt = (feld: number) => {
    const f = s.felder[feld]; if (f.art !== "ort") return false;
    const rest = gruppeFelder(s, f.gruppe!).filter((x) => x !== feld), von = s.besitz[rest[0]]?.von;
    return !!von && von !== uid && rest.every((x) => s.besitz[x]?.von === von);
  };
  const bietenBis = (feld: number) => {
    const f = s.felder[feld], komplett = feldWert(s, uid, feld) >= f.preis! * 2;
    return f.preis! * (komplett ? jeStufe(st, 0.8, 1.1, 1.4) : sperrt(feld) ? jeStufe(st, 0.55, 0.9, 1.2) : jeStufe(st, 0.55, 0.8, 0.95));
  };
  if (!p || p.pleite || s.phase !== "spiel") return null;
  // Handel, der an mich geht
  const h = s.handel.find((x) => x.an === uid);
  if (h) {
    const bekomme = h.gibFelder.reduce((a, f) => a + feldWert(s, uid, f), 0) + h.gibGeld;
    // Macht der Handel der anderen Person eine Farbe komplett, kostet das einen Aufschlag, außer ich bekomme selbst eine komplette Farbe
    const ichKomplett = h.gibFelder.some((f) => feldWertFuer(s, uid, f, h.gibFelder) > s.felder[f].preis! * 2);
    const gebe = h.nimmFelder.reduce((a, f) => a + feldWert(s, uid, f) + (!ichKomplett && feldWertFuer(s, h.von, f, h.gibFelder) > s.felder[f].preis! * 2 ? s.felder[f].preis! : 0), 0) + h.nimmGeld;
    return { a: "handelAntwort", id: h.id, ja: bekomme >= gebe * HANDEL && p.geld >= h.nimmGeld };
  }
  if (s.schritt === "auktion" && s.auktion && s.auktion.hoechst?.uid !== uid) {
    const au = s.auktion, max = Math.min(p.geld - jeStufe(st, 200, 100, 40), bietenBis(au.feld));
    const gebot = (au.hoechst?.betrag ?? 0) + (au.hoechst ? 10 : Math.max(10, Math.round(s.felder[au.feld].preis! * 0.4 / 10) * 10));
    if (gebot <= max) return { a: "bieten", betrag: gebot };
  }
  if (i !== s.dran) return null;
  switch (s.schritt) {
    case "zahlen": {
      if (s.schuld && p.geld >= s.schuld.betrag) return { a: "zahlen" };
      const abriss = besitzVon(s, uid).find((f) => kannAbreissen(s, uid, f));
      if (abriss !== undefined) return { a: "abreissen", feld: abriss };
      const verk = besitzVon(s, uid).filter((f) => kannVerkaufen(s, uid, f)).sort((a, b) => feldWert(s, uid, a) - feldWert(s, uid, b))[0];
      if (verk !== undefined) return { a: "verkaufen", feld: verk };
      return { a: "aufgeben" };
    }
    case "kaufen": {
      const f = s.felder[p.pos];
      const wert = feldWert(s, uid, p.pos);
      const komplett = wert > f.preis! * 2;
      if (st === "leicht" && !komplett && z() < 0.35) return { a: "versteigern" };
      return p.geld >= f.preis! && (p.geld - f.preis! >= RESERVE || komplett || (st === "schwer" && sperrt(p.pos) && p.geld - f.preis! >= 40)) ? { a: "kaufen" } : { a: "versteigern" };
    }
    case "wuerfeln": case "fertig": {
      const bau = besitzVon(s, uid).filter((f) => kannBauen(s, uid, f) && p.geld - s.felder[f].haus! >= BAU_RESERVE && (st !== "leicht" || s.besitz[f].stufe < 2)).sort((a, b) => s.besitz[a].stufe - s.besitz[b].stufe || s.felder[b].preis! - s.felder[a].preis!)[0];
      if (bau !== undefined) return { a: "bauen", feld: bau };
      if (s.schritt === "fertig") return { a: "zugEnde" };
      const angebot = st !== "leicht" && (s.runde + i) % (st === "schwer" ? 4 : 6) === 0 ? zukauf(s, uid, st) : null;
      if (angebot) return angebot;
      if (p.zelle > 0 && p.freikarten > 0) return { a: "zelleKarte" };
      if (p.zelle > 0 && p.geld > jeStufe(st, 99999, 400, 300)) return { a: "zelleZahlen" };
      return { a: "wuerfeln" };
    }
  }
  return null;
}
/** Bots ab mittel: fehlt genau ein Feld zu einer Farbe und gehört es jemand anderem (unbebaut), erst einen Tausch versuchen,
 *  der beiden eine Farbe komplett macht, sonst Geld anbieten (schwer mehr als mittel). Höchstens ein offenes Angebot. */
function zukauf(s: GStand, uid: string, st: Stufe): GAktion | null {
  const p = s.spieler[idx(s, uid)];
  // höchstens ein Angebot je Zug; ein altes, auf das niemand geantwortet hat, zurückziehen und neu rechnen
  if (s.botAngebot?.[uid] === s.runde) return null;
  const alt = s.handel.find((h) => h.von === uid);
  if (alt) return { a: "handelZurueck", id: alt.id };
  const gruppen = [...new Set(s.felder.filter((f) => f.art === "ort").map((f) => f.gruppe!))];
  /** Das eine fehlende Feld einer Farbe für `wer`, wenn die Farbe unbebaut ist und es jemand anderem gehört. */
  const fehlt = (wer: string, g: number) => {
    const felder = gruppeFelder(s, g), fremd = felder.filter((f) => s.besitz[f]?.von !== wer);
    if (fremd.length !== 1 || felder.some((f) => s.besitz[f]?.stufe)) return null;
    const b = s.besitz[fremd[0]];
    return b && b.von !== wer && !s.spieler[idx(s, b.von)]?.pleite ? { feld: fremd[0], von: b.von } : null;
  };
  const ziele = gruppen.map((g) => fehlt(uid, g)).filter((x) => x !== null);
  for (const z of ziele) {
    // Tausch: ein Feld von mir, das der anderen Person ihre Farbe komplett macht
    const gegen = gruppen.map((g) => fehlt(z.von, g)).find((x) => x && x.von === uid);
    if (gegen) {
      const aus = Math.max(0, Math.round((s.felder[z.feld].preis! * 1.2 - s.felder[gegen.feld].preis!) / 10) * 10);
      if (aus <= p.geld - 100) return { a: "handel", an: z.von, gibFelder: [gegen.feld], gibGeld: aus, nimmFelder: [z.feld], nimmGeld: 0 };
    }
  }
  for (const z of ziele) {
    const preis = s.felder[z.feld].preis!;
    const betrag = Math.round(Math.min(p.geld - 150, preis * jeStufe(st, 0, 1.8, 2.2)) / 10) * 10;
    if (betrag >= preis * 1.3) return { a: "handel", an: z.von, gibFelder: [], gibGeld: betrag, nimmFelder: [z.feld], nimmGeld: 0 };
  }
  return null;
}
const feldWertFuer = (s: GStand, uid: string, feld: number, plus: number[]) => {
  const f = s.felder[feld];
  if (f.art !== "ort") return f.preis!;
  const g = gruppeFelder(s, f.gruppe!);
  const nach = g.filter((x) => x === feld || s.besitz[x]?.von === uid || plus.includes(x)).length;
  return f.preis! * (nach === g.length ? 2.2 : 1);
};

export const anfang = (): Omit<GStand, "host" | "seq" | "jetzt"> => ({
  phase: "warten", felder: brett([]), spieler: [], besitz: {}, dran: 0, schritt: "wuerfeln", wurf: null, paschs: 0, nochmal: false,
  auktion: null, schuld: null, handel: [], karte: null, log: [], stapel: [], bots: 0, botStufe: "mittel", minuten: 60, startgeld: 1500, thema: "klassisch",
  ende: null, runde: 0, botBis: 0, zugSeit: 0,
});

export const ABWESEND_MS = 20000, BOT_TAKT = 1300;

/** Takt der Leitung: Warteraum, Versteigerung beenden, Bots und abwesende Spieler ziehen lassen, Zeitende. */
export function gTakt(s: GStand, jetzt: number, anwesend: Anwesend[], tempo = BOT_TAKT, z: () => number = Math.random): GStand | null {
  return angeboteAufraeumen(taktAusfuehren(s, jetzt, anwesend, tempo, z));
}
function taktAusfuehren(s: GStand, jetzt: number, anwesend: Anwesend[], tempo: number, z: () => number): GStand | null {
  const leute = mitspieler(anwesend), da = leute.map((p) => p.uid);
  if (s.phase === "warten") {
    const neu = leute.map((p, k): GSpieler => ({ uid: p.uid, name: p.name, farbe: k, geld: 0, pos: 0, zelle: 0, freikarten: 0, pleite: false, aussetzen: false }));
    const gleich = neu.length === s.spieler.length && neu.every((p, k) => s.spieler[k]?.uid === p.uid && s.spieler[k]?.name === p.name);
    return gleich ? null : { ...s, spieler: neu };
  }
  if (s.phase !== "spiel") return null;
  if (s.schritt === "auktion" && s.auktion && jetzt > s.auktion.bis) {
    const au = s.auktion, f = s.felder[au.feld];
    let n: GStand = { ...s, auktion: null, jetzt };
    const sieger = au.hoechst ? n.spieler[idx(n, au.hoechst.uid)] : undefined;
    if (au.hoechst && (!sieger || sieger.pleite || sieger.geld < au.hoechst.betrag)) {
      // Geld seit dem Gebot ausgegeben (Miete, Handel): das Gebot gilt nicht, der Ort bleibt frei
      n = notiz(n, `${sieger?.name ?? "Jemand"} kann ${au.hoechst.betrag} nicht mehr bezahlen, ${f.name} bleibt frei.`);
    } else if (au.hoechst) {
      const j = idx(n, au.hoechst.uid);
      n = notiz({ ...geldAn(n, j, -au.hoechst.betrag), besitz: { ...n.besitz, [au.feld]: { von: au.hoechst.uid, stufe: 0 } } }, `${n.spieler[j].name} ersteigert ${f.name} für ${au.hoechst.betrag}.`);
    } else n = notiz(n, `Niemand bietet für ${f.name}.`);
    return { ...n, schritt: n.nochmal ? "wuerfeln" : "fertig", zugSeit: jetzt };
  }
  if (jetzt < s.botBis) return null;
  // Wer handelt für Bots und Abwesende?
  const vertreten = (uid: string) => istBot(uid) || (!da.includes(uid) && da.length > 0);
  const alle = s.spieler.filter((p) => !p.pleite && vertreten(p.uid));
  // Reihenfolge jedes Mal zufällig drehen, sonst bieten in Versteigerungen immer die vorderen Plätze zuerst und gewinnen
  const ab = alle.length ? Math.floor(z() * alle.length) : 0;
  const kandidaten = [...alle.slice(ab), ...alle.slice(0, ab)];
  for (const p of kandidaten) {
    const istDran = s.spieler[s.dran].uid === p.uid;
    if (!istBot(p.uid) && istDran && jetzt - s.zugSeit < ABWESEND_MS) continue;
    if (!istBot(p.uid) && !istDran) continue; // Abwesende bieten nicht und handeln nicht
    const a = botZug(s, p.uid, z);
    if (!a) continue;
    const n = gAktion(s, a, p.uid, jetzt, da, z);
    if (n) return { ...n, botBis: jetzt + tempo, ...(a.a === "handel" ? { botAngebot: { ...n.botAngebot, [p.uid]: n.runde } } : {}) };
  }
  return null;
}
