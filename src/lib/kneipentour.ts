import { mitspieler, type Anwesend } from "./party-kanal";
import { jeStufe, type Stufe } from "./spielhalle/typen";
import { MINISPIELE, botWert, type MiniId } from "./kneipentour-spiele";

/* Kneipentour: Brettspiel mit Würfel, Gulden und goldenen Fässern, nach jeder Runde ein Minispiel für alle.
   Die Leitung hält den Stand und rechnet; Minispiele laufen auf jedem Gerät selbst und melden nur ihr Ergebnis. */

export type Feldart = "start" | "blau" | "rot" | "glueck" | "kneipe";
/** 30 Felder im Kreis. */
export const BRETT: Feldart[] = [
  "start", "blau", "blau", "glueck", "blau", "rot", "blau", "kneipe", "blau", "blau",
  "rot", "glueck", "blau", "blau", "rot", "blau", "kneipe", "blau", "glueck", "blau",
  "rot", "blau", "blau", "glueck", "blau", "rot", "blau", "kneipe", "glueck", "rot",
];
export const FASS_PREIS = 20, START_GULDEN = 10, MAX_DINGE = 2;
export const DINGE = {
  wuerfel: { name: "Zweiter Würfel", preis: 5, text: "Beim nächsten Wurf zwei Würfel (2 bis 20)." },
  kompass: { name: "Fass-Kompass", preis: 15, text: "Du ziehst direkt zum goldenen Fass." },
} as const;
export type Ding = keyof typeof DINGE;
export const PREISE = [10, 5, 3];

export type KSpieler = {
  uid: string; name: string; farbe: number; pos: number; gulden: number; faesser: number;
  dinge: Ding[]; minisiege: number; rot: number; gesammelt: number;
};
export type Ergebnis = { wert: number; zeit: number };
export type KStand = {
  host: string; seq: number; jetzt: number;
  phase: "warten" | "zug" | "minispiel" | "ergebnis" | "ende";
  spieler: KSpieler[];
  bots: number; botStufe: Stufe; runden: number; runde: number; thema: "silvester" | "klassisch";
  dran: number;
  schritt: "wuerfeln" | "kaufen" | "laden" | "fertig";
  wurf: number[] | null;
  /** Schritte, die nach einer Pause am Fass noch zu laufen sind */
  rest: number;
  /** Ding, das für den nächsten Wurf eingesetzt wird */
  einsatz: Ding | null;
  fass: number;
  karte: string | null;
  log: string[];
  /** Minispiel der Runde */
  mini: { id: MiniId; saat: number; start: number; bis: number; bots?: Record<string, { wert: number; um: number }> } | null;
  /** Für wen der Bot in diesem Zug schon spielt (Handy weg): dann ohne neue 20 Sekunden Wartezeit weiter */
  vertreten?: string | null;
  ergebnisse: Record<string, Ergebnis>;
  /** Ausgewertete Plätze der letzten Runde */
  wertung: { uid: string; platz: number; gulden: number; wert: number }[] | null;
  /** Bonusfässer am Ende */
  boni: { titel: string; uids: string[]; wert?: number }[];
  zugSeit: number; botBis: number;
  /** Reihenfolge der Minispiele (gemischt beim Start) */
  folge: MiniId[];
};
export type KAktion =
  | { a: "einstellen"; runden?: number; bots?: number; botStufe?: Stufe; thema?: KStand["thema"] }
  | { a: "start" } | { a: "neu" }
  | { a: "einsetzen"; ding: Ding | null }
  | { a: "wuerfeln" }
  | { a: "kaufen"; ja: boolean }
  | { a: "laden"; ding: Ding | null }
  | { a: "zugEnde" }
  | { a: "ergebnis"; id: MiniId; saat: number; wert: number }
  | { a: "weiter" };

export const istBot = (uid: string) => uid.startsWith("bot-");
const notiz = (s: KStand, t: string): KStand => ({ ...s, log: [...s.log, t].slice(-30) });
const idx = (s: KStand, uid: string) => s.spieler.findIndex((p) => p.uid === uid);
const mit = (s: KStand, i: number, f: (p: KSpieler) => KSpieler): KStand => ({ ...s, spieler: s.spieler.map((p, k) => (k === i ? f(p) : p)) });
const guldenAn = (s: KStand, i: number, b: number) => mit(s, i, (p) => ({ ...p, gulden: Math.max(0, p.gulden + b), gesammelt: p.gesammelt + Math.max(0, b) }));
const blaue = () => BRETT.map((f, i) => (f === "blau" ? i : -1)).filter((i) => i >= 0);

export const anfang = (): Omit<KStand, "host" | "seq" | "jetzt"> => ({
  phase: "warten", spieler: [], bots: 0, botStufe: "mittel", runden: 10, runde: 0, thema: "klassisch", dran: 0, schritt: "wuerfeln", wurf: null, rest: 0,
  einsatz: null, fass: 9, karte: null, log: [], mini: null, ergebnisse: {}, wertung: null, boni: [], zugSeit: 0, botBis: 0, folge: [],
});

const BILLIGSTES = Math.min(...Object.values(DINGE).map((d) => d.preis));

/** Neues Fass-Feld: ein blaues Feld, auf dem gerade niemand steht, das nicht das alte ist und nicht auf dem restlichen Weg liegt. */
function fassUmziehen(s: KStand, z: () => number, weg: number[] = []): number {
  const stufen = [
    blaue().filter((f) => f !== s.fass && !weg.includes(f) && !s.spieler.some((p) => p.pos === f)),
    blaue().filter((f) => f !== s.fass && !weg.includes(f)),
    blaue().filter((f) => f !== s.fass),
  ];
  const l = stufen.find((x) => x.length)!;
  return l[Math.floor(z() * l.length)];
}

/** Ereigniskarten auf den grünen Feldern. */
const KARTEN: { text: string; tun: (s: KStand, i: number, z: () => number) => KStand }[] = [
  { text: "Freirunde am Tresen: 10 Gulden.", tun: (s, i) => guldenAn(s, i, 10) },
  { text: "Jackpot am Automaten: 15 Gulden.", tun: (s, i) => guldenAn(s, i, 15) },
  { text: "Trinkgeld vergessen: 5 Gulden weg.", tun: (s, i) => guldenAn(s, i, -5) },
  { text: "Pech am Automaten: 10 Gulden weg.", tun: (s, i) => guldenAn(s, i, -10) },
  { text: "Geburtstag: Alle geben dir 3 Gulden.", tun: (s, i) => s.spieler.reduce((n, p, k) => {
    if (k === i) return n;
    const b = Math.min(3, n.spieler[k].gulden);
    return guldenAn(mit(n, k, (q) => ({ ...q, gulden: q.gulden - b })), i, b);
  }, s) },
  { text: "Du gibst eine Runde aus: jedem 3 Gulden.", tun: (s, i) => s.spieler.reduce((n, p, k) => {
    if (k === i) return n;
    const b = Math.min(3, n.spieler[i].gulden);
    return guldenAn(mit(n, i, (q) => ({ ...q, gulden: q.gulden - b })), k, b);
  }, s) },
  { text: "Taxi! Du tauschst den Platz mit jemand Zufälligem.", tun: (s, i, z) => {
    // nur mit jemandem, der woanders steht, sonst wäre der Tausch wirkungslos
    const andere = s.spieler.map((_, k) => k).filter((k) => k !== i && s.spieler[k].pos !== s.spieler[i].pos);
    if (!andere.length) return notiz(s, "Aber alle anderen stehen auf demselben Feld, das Taxi fährt leer weiter.");
    const k = andere[Math.floor(z() * andere.length)], a = s.spieler[i].pos, b = s.spieler[k].pos;
    return notiz(mit(mit(s, i, (p) => ({ ...p, pos: b })), k, (p) => ({ ...p, pos: a })), `${s.spieler[i].name} und ${s.spieler[k].name} tauschen die Plätze.`);
  } },
  { text: "Das goldene Fass zieht auf ein anderes Feld.", tun: (s, _i, z) => ({ ...s, fass: fassUmziehen(s, z) }) },
  { text: "Abkürzung: Du stehst direkt vor dem goldenen Fass.", tun: (s, i) => mit(s, i, (p) => ({ ...p, pos: (s.fass + BRETT.length - 1) % BRETT.length })) },
];

function zugFertig(s: KStand): KStand { return { ...s, schritt: "fertig" }; }

/** Feld wirken lassen, auf dem jemand stehen geblieben ist. */
function landen(s: KStand, i: number, z: () => number): KStand {
  const p = s.spieler[i], art = BRETT[p.pos];
  if (art === "blau") return zugFertig(notiz(guldenAn(s, i, 3), `${p.name} landet auf Blau: 3 Gulden.`));
  if (art === "rot") return zugFertig(notiz(mit(guldenAn(s, i, -3), i, (q) => ({ ...q, rot: q.rot + 1 })), `${p.name} landet auf Rot: 3 Gulden weg.`));
  if (art === "glueck") {
    const k = KARTEN[Math.floor(z() * KARTEN.length)];
    let n = notiz({ ...s, karte: k.text }, `${p.name} zieht eine Karte: ${k.text}`);
    n = k.tun(n, i, z);
    return zugFertig(n);
  }
  if (art === "kneipe") {
    if (p.dinge.length >= MAX_DINGE) return zugFertig(notiz(s, `${p.name} kehrt in die Kneipe ein, hat aber schon ${MAX_DINGE} Dinge dabei.`));
    if (p.gulden < BILLIGSTES) return zugFertig(notiz(s, `${p.name} kehrt in die Kneipe ein, hat aber nicht genug Gulden.`));
    return { ...notiz(s, `${p.name} kehrt in die Kneipe ein.`), schritt: "laden" };
  }
  return zugFertig(notiz(s, `${p.name} landet auf dem Start, hier passiert nichts.`));
}

/** Laufen: Schritt für Schritt, am Fass anhalten und fragen. */
function laufen(s: KStand, i: number, schritte: number, z: () => number): KStand {
  let n = s;
  for (let k = 0; k < schritte; k++) {
    const pos = (n.spieler[i].pos + 1) % BRETT.length;
    n = mit(n, i, (p) => ({ ...p, pos }));
    if (pos === n.fass) {
      // Ohne genug Gulden geht es weiter, nur mit Hinweis
      if (n.spieler[i].gulden >= FASS_PREIS) return { ...n, schritt: "kaufen", rest: schritte - k - 1 };
      n = notiz(n, `${n.spieler[i].name} kommt am goldenen Fass vorbei, hat aber nur ${n.spieler[i].gulden} von ${FASS_PREIS} Gulden.`);
    }
  }
  return landen({ ...n, rest: 0 }, i, z);
}

function naechster(s: KStand, jetzt: number, z: () => number): KStand {
  const n: KStand = { ...s, wurf: null, karte: null, einsatz: null, rest: 0, schritt: "wuerfeln", zugSeit: jetzt, vertreten: null };
  if (s.dran + 1 < s.spieler.length) return { ...n, dran: s.dran + 1 };
  return minispielStarten({ ...n, dran: 0 }, jetzt, z);
}

export const MINI_VORLAUF = 5000;
function minispielStarten(s: KStand, jetzt: number, z: () => number): KStand {
  const id = s.folge[(s.runde - 1) % s.folge.length] ?? MINISPIELE[0].id;
  const def = MINISPIELE.find((m) => m.id === id)!;
  const saat = Math.floor(z() * 1e9), start = jetzt + MINI_VORLAUF;
  // Bot-Ergebnisse stehen fest, zählen aber erst, wenn ein Mensch auch so weit wäre (nicht schon im Countdown)
  const bots: Record<string, { wert: number; um: number }> = {};
  for (const p of s.spieler) if (istBot(p.uid)) bots[p.uid] = { wert: botWert(id, s.botStufe, z), um: start + Math.round(def.dauer * 1000 * (0.5 + z() * 0.45)) };
  return notiz({ ...s, phase: "minispiel", mini: { id, saat, start, bis: start + def.dauer * 1000 + 6000, bots }, ergebnisse: {}, wertung: null }, `Minispiel: ${def.name}.`);
}

/** Plätze und Gulden fürs Minispiel; Gleichstand teilt sich den besseren Platz. */
export function werten(s: KStand): KStand {
  const def = MINISPIELE.find((m) => m.id === s.mini?.id);
  if (!def) return s;
  const mit = s.spieler.map((p) => ({ uid: p.uid, wert: s.ergebnisse[p.uid]?.wert ?? null }));
  const gueltig = mit.filter((x) => x.wert !== null && Number.isFinite(x.wert)) as { uid: string; wert: number }[];
  gueltig.sort((a, b) => (def.besser === "hoch" ? b.wert - a.wert : a.wert - b.wert));
  const wertung: NonNullable<KStand["wertung"]> = [];
  gueltig.forEach((x, k) => {
    const platz = k > 0 && gueltig[k - 1].wert === x.wert ? wertung[k - 1].platz : k + 1;
    wertung.push({ uid: x.uid, platz, wert: x.wert, gulden: PREISE[platz - 1] ?? 0 });
  });
  for (const x of mit) if (x.wert === null) wertung.push({ uid: x.uid, platz: s.spieler.length, wert: NaN, gulden: 0 });
  let n: KStand = { ...s, phase: "ergebnis", wertung };
  for (const w of wertung) {
    const i = idx(n, w.uid);
    if (w.gulden) n = guldenAn(n, i, w.gulden);
    if (w.platz === 1 && Number.isFinite(w.wert)) n = { ...n, spieler: n.spieler.map((p, k) => (k === i ? { ...p, minisiege: p.minisiege + 1 } : p)) };
  }
  const sieger = wertung.filter((w) => w.platz === 1 && Number.isFinite(w.wert)).map((w) => n.spieler[idx(n, w.uid)].name);
  return notiz(n, sieger.length ? `${def.name}: ${sieger.join(" und ")} ${sieger.length > 1 ? "gewinnen" : "gewinnt"}.` : `${def.name}: niemand hat mitgespielt.`);
}

/** Nach dem Minispiel: nächste Runde oder Abrechnung mit Bonusfässern. */
function rundeWeiter(s: KStand, jetzt: number): KStand {
  if (s.runde < s.runden) return { ...s, phase: "zug", runde: s.runde + 1, mini: null, ergebnisse: {}, wertung: null, dran: 0, schritt: "wuerfeln", zugSeit: jetzt };
  const besten = (titel: string, f: (p: KSpieler) => number) => { const m = Math.max(...s.spieler.map(f)); return { titel, wert: m, uids: m > 0 ? s.spieler.filter((p) => f(p) === m).map((p) => p.uid) : [] }; };
  const boni = [
    besten("Minispiel-König", (p) => p.minisiege),
    besten("Großverdiener", (p) => p.gesammelt),
    besten("Pechvogel", (p) => p.rot),
  ].filter((b) => b.uids.length);
  const spieler = s.spieler.map((p) => ({ ...p, faesser: p.faesser + boni.filter((b) => b.uids.includes(p.uid)).length }));
  return notiz({ ...s, phase: "ende", spieler, boni, mini: null, ergebnisse: {}, wertung: null }, `Abrechnung: ${rangliste({ ...s, spieler })[0]?.name ?? "niemand"} gewinnt.`);
}

/** Rangfolge: erst Fässer, dann Gulden. */
export const rangliste = (s: Pick<KStand, "spieler">) => [...s.spieler].sort((a, b) => b.faesser - a.faesser || b.gulden - a.gulden);

export function kAktion(s: KStand, a: KAktion, von: string, jetzt: number, da: string[], z: () => number = Math.random): KStand | null {
  if (!a || typeof a !== "object" || typeof von !== "string") return null;
  const leitung = von === s.host, i = idx(s, von), ich = s.spieler[i];
  const dran = s.phase === "zug" && i === s.dran && !!ich;
  const n0 = { ...s, jetzt };
  switch (a.a) {
    case "einstellen":
      if (!leitung || s.phase !== "warten") return null;
      return {
        ...s,
        runden: [5, 10, 15, 20].includes(Number(a.runden)) ? Number(a.runden) : s.runden,
        bots: typeof a.bots === "number" && Number.isFinite(a.bots) ? Math.min(7, Math.max(0, Math.round(a.bots))) : s.bots,
        botStufe: a.botStufe === "leicht" || a.botStufe === "mittel" || a.botStufe === "schwer" ? a.botStufe : s.botStufe,
        thema: a.thema === "silvester" || a.thema === "klassisch" ? a.thema : s.thema,
      };
    case "start": {
      if (!leitung || (s.phase !== "warten" && s.phase !== "ende")) return null;
      const menschen = s.spieler.filter((p) => !istBot(p.uid) && da.includes(p.uid));
      if (!menschen.length || menschen.length + s.bots < 2) return null;
      const bots = Array.from({ length: s.bots }, (_, k) => ({ uid: `bot-${k + 1}`, name: `Bot ${k + 1}` }));
      const alle = [...menschen.map((p) => ({ uid: p.uid, name: p.name })), ...bots].sort(() => z() - 0.5).slice(0, 8);
      const spieler = alle.map((p, k): KSpieler => ({ ...p, farbe: k, pos: 0, gulden: START_GULDEN, faesser: 0, dinge: [], minisiege: 0, rot: 0, gesammelt: 0 }));
      const folge = [...MINISPIELE.map((m) => m.id)].sort(() => z() - 0.5);
      const st: KStand = { ...s, phase: "zug", spieler, runde: 1, dran: 0, schritt: "wuerfeln", wurf: null, rest: 0, einsatz: null, karte: null, log: [], mini: null,
        ergebnisse: {}, wertung: null, boni: [], zugSeit: jetzt, botBis: jetzt + 1500, folge, fass: 0 };
      return notiz({ ...st, fass: fassUmziehen(st, z) }, `Los geht's. ${spieler[0].name} fängt an.`);
    }
    case "neu":
      if (!leitung) return null;
      return { ...s, phase: "warten", spieler: s.spieler.filter((p) => !istBot(p.uid)), log: [], mini: null, ergebnisse: {}, wertung: null, boni: [] };
    case "einsetzen": {
      if (!dran || s.schritt !== "wuerfeln") return null;
      if (a.ding === null) return { ...n0, einsatz: null };
      if (a.ding !== "wuerfel" && a.ding !== "kompass") return null;
      if (!ich.dinge.includes(a.ding)) return null;
      return { ...n0, einsatz: a.ding };
    }
    case "wuerfeln": {
      if (!dran || s.schritt !== "wuerfeln") return null;
      let n: KStand = { ...n0, zugSeit: jetzt, karte: null };
      if (s.einsatz) { const d = s.einsatz; n = mit(n, i, (p) => ({ ...p, dinge: p.dinge.filter((x, k) => k !== p.dinge.indexOf(d)) })); }
      if (s.einsatz === "kompass") {
        // direkt aufs Fass-Feld, dann fragen
        n = notiz(mit({ ...n, wurf: null, einsatz: null }, i, (p) => ({ ...p, pos: s.fass })), `${ich.name} folgt dem Fass-Kompass.`);
        if (ich.gulden < FASS_PREIS) return landen(notiz(n, `${ich.name} hat aber nur ${ich.gulden} von ${FASS_PREIS} Gulden.`), i, z);
        return { ...n, schritt: "kaufen", rest: 0 };
      }
      const wurf = s.einsatz === "wuerfel" ? [1 + Math.floor(z() * 10), 1 + Math.floor(z() * 10)] : [1 + Math.floor(z() * 10)];
      const augen = wurf.reduce((x, y) => x + y, 0);
      n = notiz({ ...n, wurf, einsatz: null }, `${ich.name} würfelt ${wurf.join(" und ")}.`);
      return laufen(n, i, augen, z);
    }
    case "kaufen": {
      if (!dran || s.schritt !== "kaufen") return null;
      let n: KStand = { ...n0, zugSeit: jetzt };
      if (a.ja === true && ich.gulden >= FASS_PREIS) {
        n = mit(n, i, (p) => ({ ...p, gulden: p.gulden - FASS_PREIS, faesser: p.faesser + 1 }));
        n = notiz(n, `${ich.name} kauft das goldene Fass!`);
        // nicht auf den restlichen Weg, sonst gäbe es zwei Fässer in einem Zug
        const weg = Array.from({ length: n.rest }, (_, k) => (ich.pos + k + 1) % BRETT.length);
        n = { ...n, fass: fassUmziehen(n, z, weg) };
      } else if (a.ja === true) return null;
      else n = notiz(n, `${ich.name} lässt das Fass stehen.`);
      return n.rest > 0 ? laufen({ ...n, schritt: "wuerfeln" }, i, n.rest, z) : landen(n, i, z);
    }
    case "laden": {
      if (!dran || s.schritt !== "laden") return null;
      if (a.ding === null) return zugFertig(n0);
      if (a.ding !== "wuerfel" && a.ding !== "kompass") return null;
      const d = DINGE[a.ding];
      if (ich.gulden < d.preis || ich.dinge.length >= MAX_DINGE) return null;
      const n = notiz(mit(n0, i, (p) => ({ ...p, gulden: p.gulden - d.preis, dinge: [...p.dinge, a.ding!] })), `${ich.name} kauft: ${d.name}.`);
      // Solange Platz und Geld da sind, darf noch etwas dazu
      const p = n.spieler[i];
      return p.dinge.length < MAX_DINGE && p.gulden >= BILLIGSTES ? n : zugFertig(n);
    }
    case "zugEnde":
      if (!dran || s.schritt !== "fertig") return null;
      return naechster(n0, jetzt, z);
    case "ergebnis": {
      if (s.phase !== "minispiel" || !s.mini || !ich || a.id !== s.mini.id || a.saat !== s.mini.saat) return null;
      if (s.ergebnisse[von] || typeof a.wert !== "number" || !Number.isFinite(a.wert) || jetzt < s.mini.start) return null;
      const def = MINISPIELE.find((m) => m.id === s.mini!.id)!;
      const wert = Math.max(def.grenzen[0], Math.min(def.grenzen[1], a.wert));
      return { ...n0, ergebnisse: { ...s.ergebnisse, [von]: { wert, zeit: jetzt } } };
    }
    case "weiter":
      if (!leitung) return null;
      if (s.phase === "minispiel") return { ...werten({ ...n0, ergebnisse: { ...Object.fromEntries(Object.entries(s.mini?.bots ?? {}).map(([uid, b]) => [uid, { wert: b.wert, zeit: jetzt }])), ...s.ergebnisse } }), zugSeit: jetzt };
      if (s.phase === "ergebnis") return rundeWeiter(n0, jetzt);
      return null;
  }
  return null;
}

/* ---------- Bots und Takt ---------- */

export function botZug(s: KStand, uid: string, z: () => number = Math.random): KAktion | null {
  const i = idx(s, uid), p = s.spieler[i];
  if (!p || s.phase !== "zug" || i !== s.dran) return null;
  const st = s.botStufe;
  switch (s.schritt) {
    case "wuerfeln": {
      if (!s.einsatz && p.dinge.length) {
        const weit = (s.fass - p.pos + BRETT.length) % BRETT.length;
        if (p.dinge.includes("kompass") && p.gulden >= FASS_PREIS && weit > 10) return { a: "einsetzen", ding: "kompass" };
        if (p.dinge.includes("wuerfel") && weit > 8 && st !== "leicht") return { a: "einsetzen", ding: "wuerfel" };
      }
      return { a: "wuerfeln" };
    }
    case "kaufen": return { a: "kaufen", ja: p.gulden >= FASS_PREIS && (st !== "leicht" || z() < 0.7) };
    case "laden": {
      if (p.dinge.length >= MAX_DINGE) return { a: "laden", ding: null };
      const reserve = jeStufe(st, 40, 25, 20);
      if (p.gulden - DINGE.kompass.preis >= reserve) return { a: "laden", ding: "kompass" };
      if (p.gulden - DINGE.wuerfel.preis >= reserve - 10 && st !== "leicht") return { a: "laden", ding: "wuerfel" };
      return { a: "laden", ding: null };
    }
    case "fertig": return { a: "zugEnde" };
  }
  return null;
}

export const ABWESEND_MS = 20000, BOT_TAKT = 1100, ERGEBNIS_MS = 7000;

export function kTakt(s: KStand, jetzt: number, anwesend: Anwesend[], tempo = BOT_TAKT, z: () => number = Math.random): KStand | null {
  const leute = mitspieler(anwesend), da = leute.map((p) => p.uid);
  if (s.phase === "warten") {
    const neu = leute.map((p, k): KSpieler => ({ uid: p.uid, name: p.name, farbe: k, pos: 0, gulden: START_GULDEN, faesser: 0, dinge: [], minisiege: 0, rot: 0, gesammelt: 0 }));
    const gleich = neu.length === s.spieler.length && neu.every((p, k) => s.spieler[k]?.uid === p.uid && s.spieler[k]?.name === p.name);
    return gleich ? null : { ...s, spieler: neu };
  }
  if (s.phase === "minispiel" && s.mini) {
    // Bots melden sich, sobald ihre Zeit da ist
    const faellig = Object.entries(s.mini.bots ?? {}).filter(([uid, b]) => !s.ergebnisse[uid] && jetzt >= b.um);
    const m = faellig.length ? { ...s, ergebnisse: { ...s.ergebnisse, ...Object.fromEntries(faellig.map(([uid, b]) => [uid, { wert: b.wert, zeit: jetzt }])) } } : s;
    // Fertig, wenn alle Anwesenden und Bots ihr Ergebnis haben oder die Zeit um ist
    const fehlen = m.spieler.filter((p) => (istBot(p.uid) || da.includes(p.uid)) && !m.ergebnisse[p.uid]);
    if ((!fehlen.length && jetzt >= m.mini!.start) || jetzt > m.mini!.bis) {
      const alle = { ...m, ergebnisse: { ...Object.fromEntries(Object.entries(m.mini!.bots ?? {}).map(([uid, b]) => [uid, { wert: b.wert, zeit: jetzt }])), ...m.ergebnisse } };
      return { ...werten(alle), jetzt, zugSeit: jetzt };
    }
    return faellig.length ? m : null;
  }
  if (s.phase === "ergebnis") return jetzt - s.zugSeit > ERGEBNIS_MS ? rundeWeiter({ ...s, jetzt }, jetzt) : null;
  if (s.phase !== "zug" || jetzt < s.botBis) return null;
  const p = s.spieler[s.dran];
  if (!p) return null;
  // Wer das Handy weggelegt hat, wird nach 20 s vertreten; danach spielt der Bot den Zug im Bot-Tempo zu Ende
  const weg = !da.includes(p.uid) && da.length > 0 && (jetzt - s.zugSeit > ABWESEND_MS || s.vertreten === p.uid);
  if (!istBot(p.uid) && !weg) return null;
  const a = botZug(s, p.uid, z);
  if (!a) return null;
  const basis = weg && s.vertreten !== p.uid ? notiz({ ...s, vertreten: p.uid }, `${p.name} ist gerade nicht da, der Bot spielt den Zug.`) : s;
  const n = kAktion(basis, a, p.uid, jetzt, da, z);
  return n ? { ...n, botBis: jetzt + tempo } : null;
}
