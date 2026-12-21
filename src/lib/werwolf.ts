/* Werwolf: Spiellogik ohne Oberfläche. Der Spielstand liegt nur auf dem Gerät der Spielleitung (localStorage);
   an den Beamer geht nur der öffentliche Teil (`oeffentlich`), nie die Rollen lebender Spieler. */

export type Rolle = "werwolf" | "buerger" | "seher" | "hexe" | "jaeger";
export const ROLLEN: Record<Rolle, { name: string; mehrzahl: string; team: "wolf" | "dorf"; text: string }> = {
  werwolf: { name: "Werwolf", mehrzahl: "Werwölfe", team: "wolf", text: "Erwacht nachts mit den anderen Werwölfen und sucht gemeinsam ein Opfer aus. Tagsüber tarnt er sich als Bürger." },
  buerger: { name: "Bürger", mehrzahl: "Bürger", team: "dorf", text: "Hat keine Sonderfähigkeit. Findet tagsüber mit den anderen die Werwölfe und stimmt ab." },
  seher: { name: "Seher", mehrzahl: "Seher", team: "dorf", text: "Erwacht jede Nacht und erfährt die Rolle einer Person seiner Wahl." },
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
};

export const neuesSpiel = (): Spiel => ({
  phase: "aufbau", runde: 0, spieler: [], schritt: "schlafen", seherZiel: null, opfer: null, geheilt: false, giftZiel: null,
  heiltrank: true, gifttrank: true, bmGewaehlt: false, abgestimmt: false, tote: [], neueTote: [], offen: [], rolleZeigen: true, gewinner: null, protokoll: [],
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
export function verteilen(leute: { name: string; uid?: string }[], anzahl: Record<Rolle, number>, rolleZeigen: boolean): Spiel {
  const rollen = mischen((Object.keys(anzahl) as Rolle[]).flatMap((r) => Array<Rolle>(anzahl[r]).fill(r)));
  return { ...neuesSpiel(), phase: "verteilen", rolleZeigen, spieler: leute.map((l, i) => ({ id: i + 1, name: l.name, ...(l.uid ? { uid: l.uid } : {}), rolle: rollen[i], lebt: true, bm: false })) };
}

/** Welche Handy-Abstimmung gerade offen ist (Schlüssel je Runde), sonst null. */
export function abstimmung(s: Spiel): string | null {
  if (s.phase === "nacht" && s.schritt === "werwolf") return `wolf-${s.runde}`;
  if (s.phase === "tag" && !s.offen.length && !s.bmGewaehlt) return `bm-${s.runde}`;
  if (s.phase === "tag" && !s.offen.length && !s.abgestimmt) return `tag-${s.runde}`;
  return null;
}

/** Stimmen zählen; am Tag zählt der Bürgermeister doppelt. Schlüssel 0 = niemand. */
export function zaehlen(s: Spiel, stimmen: { uid: string; ziel: number | null }[]): Map<number, number> {
  const tag = abstimmung(s)?.startsWith("tag");
  const m = new Map<number, number>();
  for (const v of stimmen) {
    const p = s.spieler.find((x) => x.uid === v.uid);
    if (!p?.lebt) continue;
    m.set(v.ziel ?? 0, (m.get(v.ziel ?? 0) ?? 0) + (tag && p.bm ? 2 : 1));
  }
  return m;
}

const name = (s: Spiel, id: number | null) => s.spieler.find((p) => p.id === id)?.name ?? "niemand";
const lebt = (s: Spiel, r: Rolle) => s.spieler.some((p) => p.lebt && p.rolle === r);
const mit = (s: Spiel, text: string): Spiel => ({ ...s, protokoll: [...s.protokoll, text] });

/** Reihenfolge der Nacht, nur mit Rollen, die noch leben (bzw. die Hexe nur, solange sie Tränke hat). */
export function nachtSchritte(s: Spiel): Nachtschritt[] {
  return ["schlafen", ...(lebt(s, "seher") ? ["seher" as const] : []), "werwolf",
    ...(lebt(s, "hexe") && (s.heiltrank || s.gifttrank) ? ["hexe" as const] : []), "aufwachen"];
}

export const nachtBeginnen = (s: Spiel): Spiel =>
  mit({ ...s, phase: "nacht", runde: s.runde + 1, schritt: "schlafen", seherZiel: null, opfer: null, geheilt: false, giftZiel: null, neueTote: [] }, `Nacht ${s.runde + 1} beginnt.`);

export function weiter(s: Spiel): Spiel {
  const l = nachtSchritte(s), i = l.indexOf(s.schritt);
  if (s.schritt === "aufwachen" || i < 0) return morgen(s);
  return { ...s, schritt: l[i + 1] };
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

export const seherSieht = (s: Spiel, id: number) => mit({ ...s, seherZiel: id }, `Der Seher sieht sich ${name(s, id)} an (${ROLLEN[s.spieler.find((p) => p.id === id)!.rolle].name}).`);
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
  abstimmung: "wolf" | "bm" | "tag" | null;
  raum?: string;
  offen: "jaeger" | "nachfolger" | null;
  gewinner: Spiel["gewinner"];
  bmGewaehlt: boolean;
  abgestimmt: boolean;
  anzahl: Partial<Record<Rolle, number>>;
};

export function oeffentlich(s: Spiel, stimmen: { uid: string; ziel: number | null }[] = [], raum?: string): Oeffentlich {
  const art = (abstimmung(s)?.split("-")[0] ?? null) as Oeffentlich["abstimmung"];
  const zahl = zaehlen(s, art === "wolf" ? [] : stimmen); // Nachtstimmen der Wölfe nie öffentlich
  const zeigen = (p: Spieler) => s.phase === "ende" || (!p.lebt && s.rolleZeigen);
  const anzahl: Partial<Record<Rolle, number>> = {};
  for (const p of s.spieler) anzahl[p.rolle] = (anzahl[p.rolle] ?? 0) + 1;
  return {
    phase: s.phase, runde: s.runde, schritt: s.schritt, gewinner: s.gewinner, bmGewaehlt: s.bmGewaehlt, abgestimmt: s.abgestimmt, anzahl, raum, abstimmung: art,
    nachtwahl: s.phase === "nacht" && (s.schritt === "werwolf" || s.schritt === "hexe")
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
  seher: "Der Seher erwacht und zeigt auf eine Person, deren Rolle er erfahren will.",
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
