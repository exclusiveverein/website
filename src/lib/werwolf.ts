import { jeStufe, type Stufe } from "./spielhalle/typen";

/* Werwolf: Spiellogik ohne Oberfläche. Der Spielstand liegt nur auf dem Gerät der Spielleitung (localStorage);
   an den Beamer geht nur der öffentliche Teil (`oeffentlich`), nie die Rollen lebender Spieler. */

export type Rolle = "werwolf" | "buerger" | "seher" | "hexe" | "jaeger";
export const ROLLEN: Record<Rolle, { name: string; mehrzahl: string; team: "wolf" | "dorf"; text: string }> = {
  werwolf: { name: "Werwolf", mehrzahl: "Werwölfe", team: "wolf", text: "Erwacht nachts mit den anderen Werwölfen und sucht gemeinsam ein Opfer aus. Tagsüber tarnt er sich als Bürger." },
  buerger: { name: "Bürger", mehrzahl: "Bürger", team: "dorf", text: "Hat keine Sonderfähigkeit. Findet tagsüber mit den anderen die Werwölfe und stimmt ab." },
  seher: { name: "Seher", mehrzahl: "Seher", team: "dorf", text: "Erwacht jede Nacht und erfährt von einer Person seiner Wahl, ob sie ein Werwolf ist." },
  hexe: { name: "Hexe", mehrzahl: "Hexen", team: "dorf", text: "Erfährt nachts das Opfer der Werwölfe. Hat einen Heiltrank (rettet das Opfer) und einen Gifttrank (tötet eine Person), jeden einmal im Spiel." },
  jaeger: { name: "Jäger", mehrzahl: "Jäger", team: "dorf", text: "Wenn er stirbt, egal wie, nimmt er sofort eine Person seiner Wahl mit in den Tod." },
};
export const BUERGERMEISTER_TEXT = "Wird am ersten Tag von allen gewählt, zusätzlich zur eigenen Rolle. Seine Stimme zählt bei der Abstimmung doppelt, bei Gleichstand entscheidet er. Stirbt er, bestimmt er seinen Nachfolger.";

export type Spieler = { id: number; name: string; rolle: Rolle; lebt: boolean; bm: boolean; uid?: string };
export type Tod = { id: number; wie: "wolf" | "gift" | "dorf" | "jaeger"; runde: number };
export type Phase = "aufbau" | "verteilen" | "nacht" | "morgen" | "tag" | "ende";
export type Nachtschritt = "schlafen" | "seher" | "werwolf" | "hexe" | "aufwachen";
/** Offene Pflichtaktion nach einem Tod: Jäger schießt, Bürgermeister bestimmt Nachfolger. */
export type Offen = { art: "jaeger" | "nachfolger"; von: number } | null;

export type Spiel = {
  phase: Phase;
  runde: number;
  spieler: Spieler[];
  schritt: Nachtschritt;
  seherZiel: number | null;
  opfer: number | null;
  geheilt: boolean;
  giftZiel: number | null;
  heiltrank: boolean;
  gifttrank: boolean;
  bmGewaehlt: boolean;
  abgestimmt: boolean;
  tote: Tod[];
  neueTote: number[];
  offen: Offen[];
  rolleZeigen: boolean;
  gewinner: "wolf" | "dorf" | "niemand" | null;
  protokoll: string[];
  /** leitung: Spielleitung trägt ein (Handys schlagen vor). auto: Rollen handeln am Handy, das Spiel läuft von selbst. */
  modus: "leitung" | "auto";
  /** Anti-Schummeln: Beamer zeigt nichts Geheimes aus der Nacht, Schritte toter Rollen dauern trotzdem. */
  antiCheat: boolean;
  thema: "klassisch" | "silvester";
  seherWissen: { id: number; werwolf: boolean; runde: number }[];
  /** Wie geschickt Bots spielen (fehlt in alten Ständen: mittel). */
  botStufe?: Stufe;
  /** Aktueller Schritt erledigt (z. B. Hexe hat entschieden), für den Automatik-Ablauf. */
  erledigt: boolean;
};

/** 20.12. bis 6.1.: Silvester-Aussehen als Vorgabe. */
export const rundUmSilvester = (d = new Date()) => (d.getMonth() === 11 && d.getDate() >= 20) || (d.getMonth() === 0 && d.getDate() <= 6);
export const neuesSpiel = (): Spiel => ({
  phase: "aufbau", runde: 0, spieler: [], schritt: "schlafen", seherZiel: null, opfer: null, geheilt: false, giftZiel: null,
  heiltrank: true, gifttrank: true, bmGewaehlt: false, abgestimmt: false, tote: [], neueTote: [], offen: [], rolleZeigen: true, gewinner: null, protokoll: [],
  modus: "leitung", antiCheat: false, thema: rundUmSilvester() ? "silvester" : "klassisch", seherWissen: [], erledigt: false,
});

/** Vorschlag: etwa ein Werwolf auf vier Leute, Seher und Hexe ab 6, Jäger ab 8. */
export function vorschlag(n: number): Record<Rolle, number> {
  const werwolf = Math.max(1, Math.round(n / 4));
  const seher = n >= 6 ? 1 : 0, hexe = n >= 6 ? 1 : 0, jaeger = n >= 8 ? 1 : 0;
  return { werwolf, seher, hexe, jaeger, buerger: Math.max(0, n - werwolf - seher - hexe - jaeger) };
}

function mischen<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Rollen zufällig verteilen. `uid` = Konto eines Mitspielers, der per Handy dabei ist. */
export function verteilen(leute: { name: string; uid?: string }[], anzahl: Record<Rolle, number>, rolleZeigen: boolean,
  einst: Partial<Pick<Spiel, "modus" | "antiCheat" | "thema" | "botStufe">> = {}): Spiel {
  const rollen = mischen((Object.keys(anzahl) as Rolle[]).flatMap((r) => Array<Rolle>(anzahl[r]).fill(r)));
  return { ...neuesSpiel(), ...einst, phase: "verteilen", rolleZeigen, spieler: leute.map((l, i) => ({ id: i + 1, name: l.name, ...(l.uid ? { uid: l.uid } : {}), rolle: rollen[i], lebt: true, bm: false })) };
}

/** Welche Handy-Abstimmung gerade offen ist (Schlüssel je Runde), sonst null. */
export function abstimmung(s: Spiel): string | null {
  const o = s.offen[0];
  if (o && (s.phase === "morgen" || s.phase === "tag")) return `${o.art}-${s.runde}-${o.von}`;
  // Mit Anti-Schummeln bleibt der Schlüssel gleich, auch wenn Seher oder Hexe tot sind (abstimmen darf dann niemand)
  if (s.phase === "nacht" && s.schritt === "seher" && (lebt(s, "seher") || s.antiCheat)) return `seher-${s.runde}`;
  if (s.phase === "nacht" && s.schritt === "werwolf") return `wolf-${s.runde}`;
  if (s.phase === "nacht" && s.schritt === "hexe" && ((lebt(s, "hexe") && (s.heiltrank || s.gifttrank || s.geheilt || s.giftZiel)) || s.antiCheat)) return `hexe-${s.runde}`;
  if (s.phase === "tag" && !s.offen.length && !s.bmGewaehlt) return `bm-${s.runde}`;
  if (s.phase === "tag" && !s.offen.length && !s.abgestimmt) return `tag-${s.runde}`;
  return null;
}

/** Stimmen zählen; am Tag zählt der Bürgermeister doppelt. Schlüssel 0 = niemand. */
export function zaehlen(s: Spiel, stimmen: { uid: string; ziel: number | null }[]): Map<number, number> {
  const key = abstimmung(s) ?? "";
  const tag = key.startsWith("tag"), einzeln = key.split("-").length === 3;
  const m = new Map<number, number>();
  for (const v of stimmen) {
    const p = s.spieler.find((x) => x.uid === v.uid);
    if (!p || (!p.lebt && !einzeln)) continue;
    m.set(v.ziel ?? 0, (m.get(v.ziel ?? 0) ?? 0) + (tag && p.bm ? 2 : 1));
  }
  return m;
}

const name = (s: Spiel, id: number | null) => s.spieler.find((p) => p.id === id)?.name ?? "niemand";
const lebt = (s: Spiel, r: Rolle) => s.spieler.some((p) => p.lebt && p.rolle === r);
const mit = (s: Spiel, text: string): Spiel => ({ ...s, protokoll: [...s.protokoll, text] });

/** Reihenfolge der Nacht: nur Rollen, die noch leben (bzw. Hexe mit Tränken).
 *  Mit Anti-Schummeln bleiben die Schritte drin, solange es die Rolle im Spiel gab, damit niemand am Ablauf merkt, wer tot ist. */
export function nachtSchritte(s: Spiel): Nachtschritt[] {
  const gab = (r: Rolle) => s.spieler.some((p) => p.rolle === r);
  const seher = s.antiCheat ? gab("seher") : lebt(s, "seher");
  const hexe = s.antiCheat ? gab("hexe") : lebt(s, "hexe") && (s.heiltrank || s.gifttrank);
  return ["schlafen", ...(seher ? ["seher" as const] : []), "werwolf", ...(hexe ? ["hexe" as const] : []), "aufwachen"];
}

export const nachtBeginnen = (s: Spiel): Spiel =>
  mit({ ...s, phase: "nacht", runde: s.runde + 1, schritt: "schlafen", seherZiel: null, opfer: null, geheilt: false, giftZiel: null, neueTote: [], erledigt: false }, `Nacht ${s.runde + 1} beginnt.`);

export function weiter(s: Spiel): Spiel {
  const l = nachtSchritte(s), i = l.indexOf(s.schritt);
  if (s.schritt === "aufwachen" || i < 0) return morgen(s);
  return { ...s, schritt: l[i + 1], erledigt: false };
}

/** Stirbt jemand: als tot markieren, Jäger und Bürgermeister lösen Pflichtaktionen aus. */
function sterben(s: Spiel, id: number, wie: Tod["wie"]): Spiel {
  const p = s.spieler.find((x) => x.id === id);
  if (!p || !p.lebt) return s;
  const offen = [...s.offen];
  if (p.rolle === "jaeger") offen.push({ art: "jaeger", von: id });
  if (p.bm) offen.push({ art: "nachfolger", von: id });
  return {
    ...s, offen,
    spieler: s.spieler.map((x) => (x.id === id ? { ...x, lebt: false } : x)),
    tote: [...s.tote, { id, wie, runde: s.runde }],
    neueTote: [...s.neueTote, id],
  };
}

export function gewinnerPruefen(s: Spiel): Spiel {
  const lebende = s.spieler.filter((p) => p.lebt);
  const woelfe = lebende.filter((p) => p.rolle === "werwolf").length;
  if (s.offen.length) return s; // erst Jäger/Nachfolger abwarten
  const g = !lebende.length ? "niemand" : !woelfe ? "dorf" : woelfe >= lebende.length - woelfe ? "wolf" : null;
  return g ? mit({ ...s, phase: "ende", gewinner: g }, g === "wolf" ? "Die Werwölfe gewinnen." : g === "dorf" ? "Das Dorf gewinnt." : "Niemand überlebt.") : s;
}

function morgen(s: Spiel): Spiel {
  let t: Spiel = { ...s, phase: "morgen", neueTote: [] };
  if (s.opfer && !s.geheilt) t = mit(sterben(t, s.opfer, "wolf"), `Die Werwölfe töten ${name(s, s.opfer)}.`);
  else if (s.opfer) t = mit(t, `Die Hexe rettet ${name(s, s.opfer)}.`);
  if (s.giftZiel) t = mit(sterben(t, s.giftZiel, "gift"), `Die Hexe vergiftet ${name(s, s.giftZiel)}.`);
  return gewinnerPruefen(t);
}

export const seherSieht = (s: Spiel, id: number) => mit({
  ...s, seherZiel: id,
  seherWissen: [...s.seherWissen.filter((w) => w.runde !== s.runde), { id, werwolf: s.spieler.find((p) => p.id === id)?.rolle === "werwolf", runde: s.runde }],
}, `Der Seher sieht sich ${name(s, id)} an (${ROLLEN[s.spieler.find((p) => p.id === id)!.rolle].name}).`);
export const woelfeWaehlen = (s: Spiel, id: number) => ({ ...s, opfer: id });
export const heilen = (s: Spiel, an: boolean): Spiel => ({ ...s, geheilt: an, heiltrank: an ? false : s.heiltrank || s.geheilt });
export const vergiften = (s: Spiel, id: number | null): Spiel => ({ ...s, giftZiel: id, gifttrank: id === null ? s.gifttrank || s.giftZiel !== null : false });

export const tagBeginnen = (s: Spiel): Spiel => ({ ...s, phase: "tag", neueTote: [], abgestimmt: false });
export const bmWaehlen = (s: Spiel, id: number): Spiel =>
  mit({ ...s, bmGewaehlt: true, spieler: s.spieler.map((p) => ({ ...p, bm: p.id === id })) }, `${name(s, id)} wird Bürgermeister.`);

export function hinrichten(s: Spiel, id: number | null): Spiel {
  if (id === null) return mit({ ...s, neueTote: [], abgestimmt: true }, `Tag ${s.runde}: Das Dorf richtet niemanden hin.`);
  return gewinnerPruefen(mit(sterben({ ...s, neueTote: [], abgestimmt: true }, id, "dorf"), `Tag ${s.runde}: Das Dorf richtet ${name(s, id)} hin.`));
}

/** Offene Aktion erledigen: Jäger erschießt jemanden bzw. Bürgermeister-Amt geht weiter. */
export function offenErledigen(s: Spiel, ziel: number | null): Spiel {
  const [o, ...rest] = s.offen;
  if (!o) return s;
  let t: Spiel = { ...s, offen: rest };
  if (o.art === "jaeger") t = ziel ? mit(sterben(t, ziel, "jaeger"), `Der Jäger ${name(s, o.von)} erschießt ${name(s, ziel)}.`) : t;
  else t = mit({ ...t, spieler: t.spieler.map((p) => ({ ...p, bm: p.id === ziel })) }, ziel ? `${name(s, ziel)} wird neuer Bürgermeister.` : "Das Bürgermeister-Amt bleibt leer.");
  return gewinnerPruefen(t);
}

/* ---------- Öffentlicher Stand für den Beamer ---------- */
export type Oeffentlich = {
  phase: Phase;
  runde: number;
  schritt: Nachtschritt;
  spieler: { id: number; name: string; lebt: boolean; bm: boolean; rolle?: Rolle }[];
  neueTote: { name: string; rolle?: Rolle }[];
  /** Nur während Werwolf- bzw. Hexen-Schritt: Wahl zum Prüfen für die, die gerade die Augen offen haben. */
  nachtwahl: { art: "wolf" | "hexe"; opfer: string | null; gerettet: boolean; gift: string | null } | null;
  stimmen: { name: string; anzahl: number }[];
  abstimmung: string | null;
  modus: Spiel["modus"];
  antiCheat: boolean;
  thema: Spiel["thema"];
  raum?: string;
  offen: "jaeger" | "nachfolger" | null;
  gewinner: Spiel["gewinner"];
  bmGewaehlt: boolean;
  abgestimmt: boolean;
  anzahl: Partial<Record<Rolle, number>>;
};

export function oeffentlich(s: Spiel, stimmen: { uid: string; ziel: number | null }[] = [], raum?: string): Oeffentlich {
  const art = abstimmung(s)?.split("-")[0] ?? null;
  const zahl = zaehlen(s, art === "tag" || art === "bm" ? stimmen : []); // nur Tagesstimmen sind öffentlich
  const zeigen = (p: Spieler) => s.phase === "ende" || (!p.lebt && s.rolleZeigen);
  const anzahl: Partial<Record<Rolle, number>> = {};
  for (const p of s.spieler) anzahl[p.rolle] = (anzahl[p.rolle] ?? 0) + 1;
  return {
    phase: s.phase, runde: s.runde, schritt: s.schritt, gewinner: s.gewinner, bmGewaehlt: s.bmGewaehlt, abgestimmt: s.abgestimmt, anzahl, raum, abstimmung: art,
    modus: s.modus, antiCheat: s.antiCheat, thema: s.thema,
    nachtwahl: !s.antiCheat && s.phase === "nacht" && (s.schritt === "werwolf" || s.schritt === "hexe")
      ? { art: s.schritt === "werwolf" ? "wolf" : "hexe", opfer: s.opfer ? name(s, s.opfer) : null, gerettet: s.geheilt, gift: s.schritt === "hexe" && s.giftZiel ? name(s, s.giftZiel) : null }
      : null,
    stimmen: [...zahl].sort((a, b) => b[1] - a[1]).map(([id, anzahl]) => ({ name: id ? name(s, id) : "Niemand", anzahl })),
    offen: s.offen[0]?.art ?? null,
    spieler: s.spieler.map((p) => ({ id: p.id, name: p.name, lebt: p.lebt, bm: p.bm, ...(zeigen(p) ? { rolle: p.rolle } : {}) })),
    // Wer in dieser Nacht gestorben ist, sieht der Beamer erst am Morgen
    neueTote: s.phase === "nacht" ? [] : s.neueTote.map((id) => {
      const p = s.spieler.find((x) => x.id === id)!;
      return { name: p.name, ...(zeigen(p) ? { rolle: p.rolle } : {}) };
    }),
  };
}

/** Was die Spielleitung vorliest; der Beamer zeigt denselben Satz. */
export const ANSAGE: Record<Nachtschritt, string> = {
  schlafen: "Es wird Nacht im Dorf. Alle schließen die Augen.",
  seher: "Der Seher erwacht und zeigt auf eine Person. Er erfährt, ob sie ein Werwolf ist.",
  werwolf: "Die Werwölfe erwachen und einigen sich still auf ein Opfer.",
  hexe: "Die Hexe erwacht. Sie sieht das Opfer und darf ihre Tränke einsetzen.",
  aufwachen: "Der Morgen graut. Alle öffnen die Augen.",
};

/* ---------- Eingriffe der Spielleitung (letzte Entscheidung, jederzeit) ---------- */
export function spielerAendern(s: Spiel, id: number, patch: Partial<Pick<Spieler, "name" | "rolle" | "lebt" | "bm">>): Spiel {
  const alt = s.spieler.find((p) => p.id === id);
  if (!alt) return s;
  const spieler = s.spieler.map((p) => (p.id === id ? { ...p, ...patch } : patch.bm ? { ...p, bm: false } : p));
  const teile = [
    patch.name !== undefined && patch.name !== alt.name && `${alt.name} heißt jetzt ${patch.name}`,
    patch.rolle && patch.rolle !== alt.rolle && `${patch.name ?? alt.name} ist jetzt ${ROLLEN[patch.rolle].name}`,
    patch.lebt !== undefined && patch.lebt !== alt.lebt && `${patch.name ?? alt.name} ${patch.lebt ? "lebt wieder" : "ist tot"}`,
    patch.bm !== undefined && patch.bm !== alt.bm && `${patch.name ?? alt.name} ${patch.bm ? "ist Bürgermeister" : "ist nicht mehr Bürgermeister"}`,
  ].filter(Boolean);
  return mit({ ...s, spieler, bmGewaehlt: s.bmGewaehlt || !!patch.bm }, `Spielleitung: ${teile.join(", ") || "Änderung"}.`);
}

/** Jemanden ins laufende Spiel holen (z. B. Handy, das später beigetreten ist). Ohne Rolle: zufällig Bürger oder Werwolf im üblichen Verhältnis. */
export function spielerHinzu(s: Spiel, name: string, rolle: Rolle | "zufall", uid?: string): Spiel {
  const r: Rolle = rolle !== "zufall" ? rolle : Math.random() < 0.25 ? "werwolf" : "buerger";
  const id = Math.max(0, ...s.spieler.map((p) => p.id)) + 1;
  return mit({ ...s, spieler: [...s.spieler, { id, name, rolle: r, lebt: true, bm: false, ...(uid ? { uid } : {}) }] }, `Spielleitung: ${name} kommt dazu (${ROLLEN[r].name}).`);
}

export const spielerEntfernen = (s: Spiel, id: number): Spiel =>
  mit({ ...s, spieler: s.spieler.filter((p) => p.id !== id), offen: s.offen.filter((o) => o && o.von !== id) }, `Spielleitung: ${name(s, id)} ist raus.`);

export const siegerSetzen = (s: Spiel, g: NonNullable<Spiel["gewinner"]>): Spiel =>
  mit({ ...s, phase: "ende", gewinner: g, offen: [] }, `Spielleitung beendet das Spiel: ${g === "wolf" ? "Werwölfe gewinnen" : g === "dorf" ? "Dorf gewinnt" : "niemand gewinnt"}.`);

/* ---------- Private Infos fürs eigene Handy ---------- */
export type Geheim = { gesehen?: { name: string; werwolf: boolean; runde: number }[]; opfer?: string | null; heiltrank?: boolean; gifttrank?: boolean } | null;
export function geheimFuer(s: Spiel, p: Spieler): Geheim {
  if (p.rolle === "seher") return { gesehen: s.seherWissen.map((w) => ({ name: name(s, w.id), werwolf: w.werwolf, runde: w.runde })) };
  if (p.rolle === "hexe") {
    if (!p.lebt) return { heiltrank: s.heiltrank, gifttrank: s.gifttrank };
    const jetzt = s.phase === "nacht" && s.schritt === "hexe";
    return { heiltrank: s.heiltrank || (jetzt && s.geheilt), gifttrank: s.gifttrank || (jetzt && s.giftZiel !== null), ...(jetzt ? { opfer: s.opfer ? name(s, s.opfer) : null } : {}) };
  }
  return null;
}

/* ---------- Automatik: Spiel läuft von selbst, Rollen handeln am Handy ---------- */
export type Stimme = { uid: string; ziel: number | null; daten?: { heilen?: boolean; gift?: number | null } | null };

/** Feste Pseudo-Dauer für Schritte toter Rollen (6–12 s), damit Länge nichts verrät. */
const tarnung = (s: Spiel) => (s.antiCheat ? 6000 + ((s.runde * 7919 + s.schritt.length * 104729) % 6000) : 1500);

function mehrheit(m: Map<number, number>, bmZiel: number | null | undefined, zufall: () => number): { id: number | null; gleich: boolean } {
  const l = [...m].sort((a, b) => b[1] - a[1]);
  if (!l.length) return { id: null, gleich: false };
  const vorn = l.filter(([, n]) => n === l[0][1]).map(([id]) => id);
  if (vorn.length === 1) return { id: vorn[0] || null, gleich: false };
  if (bmZiel !== undefined) return { id: bmZiel !== null && vorn.includes(bmZiel) ? bmZiel || null : null, gleich: true };
  return { id: vorn[Math.floor(zufall() * vorn.length)] || null, gleich: true };
}

/** Abstimmung jetzt auswerten (auch wenn nicht alle abgestimmt haben). Am Tag entscheidet bei Gleichstand der Bürgermeister, sonst stirbt niemand; beim Bürgermeister und bei Wölfen entscheidet das Los. */
export function auswerten(s: Spiel, stimmen: Stimme[], zufall: () => number = Math.random): Spiel | null {
  const key = abstimmung(s);
  if (!key) return null;
  const m = zaehlen(s, stimmen);
  if (key.startsWith("bm")) { const r = mehrheit(m, undefined, zufall); return r.id ? (r.gleich ? mit(bmWaehlen(s, r.id), "Bei Gleichstand hat das Los entschieden.") : bmWaehlen(s, r.id)) : null; }
  if (key.startsWith("tag")) {
    const bm = s.spieler.find((p) => p.bm && p.lebt);
    const bmStimme = bm ? stimmen.find((v) => v.uid === bm.uid)?.ziel ?? null : null;
    return hinrichten(s, mehrheit(m, bm?.uid ? bmStimme : null, zufall).id);
  }
  if (key.startsWith("wolf")) { const r = mehrheit(m, undefined, zufall); return r.id ? woelfeWaehlen(s, r.id) : null; }
  return null;
}

/**
 * Ein Schritt der Automatik. `ms` = Zeit seit dem letzten Wechsel. Gibt den neuen Stand zurück oder null (noch warten).
 * Hängt etwas an jemandem ohne Handy, passiert nichts: dann entscheidet die Spielleitung.
 */
export function autoWeiter(s: Spiel, stimmen: Stimme[], ms: number, zufall: () => number = Math.random): Spiel | null {
  if (s.modus !== "auto" || s.phase === "aufbau" || s.phase === "verteilen" || s.phase === "ende") return null;
  const lebende = s.spieler.filter((p) => p.lebt);
  const von = (uid?: string) => stimmen.find((v) => v.uid === uid);
  const o = s.offen[0];
  if (o && (s.phase === "morgen" || s.phase === "tag")) {
    const p = s.spieler.find((x) => x.id === o.von);
    const v = p?.uid ? von(p.uid) : undefined;
    // nur Lebende außer sich selbst; „niemand“ ist erlaubt
    if (!v || (v.ziel !== null && !lebende.some((x) => x.id === v.ziel && x.id !== o.von))) return null;
    return offenErledigen(s, v.ziel);
  }
  if (s.phase === "nacht") {
    if (s.schritt === "schlafen") return ms >= 5000 ? weiter(s) : null;
    if (s.schritt === "aufwachen") return ms >= 4000 ? weiter(s) : null;
    if (s.schritt === "seher") {
      const seher = lebende.find((p) => p.rolle === "seher");
      if (!seher) return ms >= tarnung(s) ? weiter(s) : null;
      if (s.seherZiel) return ms >= 6000 ? weiter(s) : null; // Zeit zum Lesen
      const v = seher.uid ? von(seher.uid) : undefined;
      return v?.ziel && v.ziel !== seher.id && lebende.some((x) => x.id === v.ziel) ? seherSieht(s, v.ziel) : null;
    }
    if (s.schritt === "werwolf") {
      if (s.opfer) return ms >= 2500 ? weiter(s) : null;
      const woelfe = lebende.filter((p) => p.rolle === "werwolf");
      if (!woelfe.length || woelfe.some((w) => !w.uid)) return null;
      const ziele = woelfe.map((w) => von(w.uid)?.ziel ?? null);
      const beute = (id: number | null) => lebende.some((x) => x.id === id && x.rolle !== "werwolf");
      return ziele.every((z) => z !== null && z === ziele[0]) && beute(ziele[0]) ? woelfeWaehlen(s, ziele[0]!) : null; // einstimmig
    }
    if (s.schritt === "hexe") {
      const hexe = lebende.find((p) => p.rolle === "hexe");
      if (!hexe || !(s.heiltrank || s.gifttrank || s.geheilt || s.giftZiel)) return ms >= tarnung(s) ? weiter(s) : null;
      if (s.erledigt) return ms >= 2000 ? weiter(s) : null;
      const v = hexe.uid ? von(hexe.uid) : undefined;
      if (!v?.daten) return null;
      let t = s;
      if (v.daten.heilen && s.opfer && (s.heiltrank || s.geheilt)) t = heilen(t, true);
      if (v.daten.gift && (s.gifttrank || s.giftZiel)) t = vergiften(t, v.daten.gift);
      return { ...t, erledigt: true };
    }
  }
  if (s.phase === "morgen") return s.gewinner ? null : ms >= 8000 ? tagBeginnen(s) : null;
  if (s.phase === "tag") {
    if (s.abgestimmt) return ms >= 8000 ? nachtBeginnen(s) : null;
    if (lebende.some((p) => !p.uid)) return null; // Leute ohne Handy: Spielleitung schließt die Abstimmung
    return lebende.every((p) => von(p.uid)) ? auswerten(s, stimmen, zufall) : null;
  }
  return null;
}

/** Kennung des aktuellen Schritts: wechselt sie, beginnt die Zeitmessung der Automatik neu. */
export const schrittKennung = (s: Spiel) =>
  [s.phase, s.runde, s.schritt, s.offen.length, s.abgestimmt, s.bmGewaehlt, s.seherZiel, s.opfer, s.erledigt].join("|");

/** Bots: Mitspieler ohne Mensch dahinter (uid „bot-…“), zum Ausprobieren mit wenigen Leuten. */
export const istBot = (p?: { uid?: string } | null) => !!p?.uid?.startsWith("bot-");
/** Fester Zufall je Text, damit ein Bot im selben Schritt nicht ständig umentscheidet. */
function wuerfel(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

/** Stimmen der Bots zur offenen Abstimmung. Wolf-Bots schließen sich der Wahl eines menschlichen Werwolfs an. */
export function botStimmen(s: Spiel, menschen: Stimme[]): Stimme[] {
  const key = abstimmung(s);
  if (!key) return [];
  // leicht: alles zufällig. mittel: Werwölfe stimmen nicht gegeneinander, der Seher prüft niemanden doppelt.
  // schwer: dazu folgt das Dorf der Mehrheit der Menschen, der Seher stimmt gegen erkannte Werwölfe, die Hexe heilt immer, das Rudel jagt den Bürgermeister.
  const st = s.botStufe ?? "mittel";
  const lebende = s.spieler.filter((p) => p.lebt);
  const wahl = (salz: string, kandidaten: Spieler[]) => (kandidaten.length ? kandidaten[Math.floor(wuerfel(`${key}|${salz}`) * kandidaten.length)].id : null);
  const andere = (p: Spieler) => lebende.filter((x) => x.id !== p.id);
  const o = s.offen[0];
  if (o && (s.phase === "morgen" || s.phase === "tag")) {
    const p = s.spieler.find((x) => x.id === o.von);
    if (!p || !istBot(p)) return [];
    // Jäger aus dem Dorf schießt (ab mittel) nicht auf erkannte Unschuldige, ein Werwolf als Bürgermeister vererbt an einen Werwolf
    const kandidaten = st === "leicht" ? andere(p) : p.rolle === "werwolf"
      ? (andere(p).filter((x) => x.rolle === "werwolf").length ? andere(p).filter((x) => x.rolle === "werwolf") : andere(p))
      : andere(p).filter((x) => !(o.art === "jaeger" && s.seherWissen.some((w) => w.id === x.id && !w.werwolf)));
    return [{ uid: p.uid!, ziel: wahl(String(p.id), kandidaten.length ? kandidaten : andere(p)) }];
  }
  if (key.startsWith("tag") || key.startsWith("bm")) {
    // Wen die Menschen gerade vorne haben (für schwere Bots, die sich der Mehrheit anschließen)
    const zaehl = new Map<number, number>();
    for (const v of menschen) if (typeof v.ziel === "number") zaehl.set(v.ziel, (zaehl.get(v.ziel) ?? 0) + 1);
    const vorne = [...zaehl.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
    return lebende.filter(istBot).map((p) => {
      let kand = andere(p);
      if (st !== "leicht" && p.rolle === "werwolf") kand = key.startsWith("bm") ? kand.filter((x) => x.rolle === "werwolf") : kand.filter((x) => x.rolle !== "werwolf");
      if (!kand.length) kand = andere(p);
      if (st === "schwer") {
        if (p.rolle === "seher" && key.startsWith("tag")) {
          const wolf = kand.find((x) => s.seherWissen.some((w) => w.id === x.id && w.werwolf));
          if (wolf) return { uid: p.uid!, ziel: wolf.id };
        }
        const mehrheit = vorne.find((id) => kand.some((x) => x.id === id));
        if (mehrheit !== undefined) return { uid: p.uid!, ziel: mehrheit };
      }
      return { uid: p.uid!, ziel: wahl(String(p.id), kand) };
    });
  }
  if (key.startsWith("wolf")) {
    const woelfe = lebende.filter((p) => p.rolle === "werwolf");
    const mensch = woelfe.map((w) => menschen.find((v) => v.uid === w.uid)?.ziel).find((z) => z);
    const beute = lebende.filter((x) => x.rolle !== "werwolf");
    const bm = st === "schwer" ? beute.find((x) => x.bm) : undefined;
    const ziel = mensch ?? bm?.id ?? wahl("rudel", beute);
    return woelfe.filter(istBot).map((w) => ({ uid: w.uid!, ziel }));
  }
  if (key.startsWith("seher")) {
    const p = lebende.find((x) => x.rolle === "seher");
    if (!p || !istBot(p)) return [];
    const neu = andere(p).filter((x) => !s.seherWissen.some((w) => w.id === x.id));
    return [{ uid: p.uid!, ziel: wahl("seher", st === "leicht" || !neu.length ? andere(p) : neu) }];
  }
  if (key.startsWith("hexe")) {
    const p = lebende.find((x) => x.rolle === "hexe");
    return p && istBot(p) ? [{ uid: p.uid!, ziel: null, daten: { heilen: s.heiltrank && !!s.opfer && wuerfel(`${key}|heilen`) < jeStufe(st, 0.3, 0.5, 1), gift: null } }] : [];
  }
  return [];
}
