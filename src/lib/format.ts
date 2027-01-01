// Turnierformat je Teamzahl. Muss zu privat.format() in supabase/migrations passen.
export type Format = { teams: number; gruppen: number; weiter: number; gruppenspiele: number; koSpiele: number; groessen: number[] };

const PAARE: Record<string, string[]> = {
  "1-2": ["1.1:1.2"],
  "1-4": ["1.1:1.4", "1.2:1.3"],
  "2-1": ["1.1:2.1"],
  "2-2": ["1.1:2.2", "2.1:1.2"],
  "4-2": ["1.1:2.2", "3.1:4.2", "2.1:1.2", "4.1:3.2"],
};

export function teamsAusToepfen(t1: number, t2: number) {
  const paare = Math.min(t1, t2);
  return paare + Math.ceil((Math.max(t1, t2) - paare) / 2);
}

/** Kleinste Teamzahl, ab der sich 1 oder 2 Gruppen wählen lassen (wie in `offen()`). */
export const MIN_TEAMS: Record<1 | 2, number> = { 1: 3, 2: 4 };

/** Ohne `wahl` nach Teamzahl (wie privat.format), sonst 1 oder 2 Gruppen wie in `offen()` bei `gruppen`. */
export function format(teams: number, wahl?: 1 | 2): Format {
  const eigen = wahl && teams >= MIN_TEAMS[wahl];
  const gruppen = eigen ? wahl : teams <= 2 ? 0 : teams <= 8 ? 1 : teams <= 11 ? 2 : 4;
  const weiter = eigen ? (wahl === 1 ? (teams === 3 ? 2 : 4) : teams >= 6 ? 2 : 1) : teams <= 2 ? 0 : teams === 3 ? 2 : teams <= 8 ? 4 : 2;
  const groessen = Array.from({ length: gruppen }, (_, i) => Math.floor(teams / gruppen) + (i < teams % gruppen ? 1 : 0));
  const gruppenspiele = groessen.reduce((s, k) => s + (k * (k - 1)) / 2, 0);
  const paare = gruppen ? PAARE[`${gruppen}-${weiter}`].length : 1;
  const koSpiele = paare * 2 - 1 + (paare > 1 ? 1 : 0);
  return { teams, gruppen, weiter, gruppenspiele, koSpiele, groessen };
}

export const gruppenName = (n: number) => `Gruppe ${"ABCD"[n - 1]}`;

/** Platzhalter-Spiele fuer die Vorschau des Turnierbaums; Team-IDs sind Beschriftungen wie „1. Gruppe A“. */
export function vorschauBaum(f: Format) {
  if (!f.gruppen) return [];
  const paare = PAARE[`${f.gruppen}-${f.weiter}`];
  const label = (s: string) => { const [g, p] = s.split("."); return `${p}. ${gruppenName(Number(g))}`; };
  const runden = paare.length === 1 ? 1 : paare.length === 2 ? 2 : 3;
  const leer = { turnier_id: "vorschau", phase: "ko", gruppe: null, becher_a: null, becher_b: null, tisch: null };
  const spiele = paare.map((p, i) => { const [a, b] = p.split(":"); return { ...leer, id: `v1-${i}`, runde: 1, position: i + 1, team_a: label(a), team_b: label(b), reihenfolge: i }; });
  for (let r = 2, k = paare.length / 2; r <= runden; r++, k /= 2)
    for (let i = 1; i <= k; i++) spiele.push({ ...leer, id: `v${r}-${i}`, runde: r, position: i, team_a: null as unknown as string, team_b: null as unknown as string, reihenfolge: r * 100 + i });
  if (runden > 1) spiele.push({ ...leer, id: "v-p3", runde: runden, position: 0, team_a: null as unknown as string, team_b: null as unknown as string, reihenfolge: 999 });
  return spiele;
}
