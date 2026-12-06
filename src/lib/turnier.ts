import type { Spiel, Team } from "./supabase";

export type Zeile = { key: string; name: string; zusatz?: string; sp: number; s: number; d: number; c: number; f: number; los: number };

function addiere(z: Zeile, eigen: number, fremd: number, straf = 0) {
  z.sp++; z.s += eigen > fremd ? 1 : 0; z.d += eigen - fremd; z.c += eigen; z.f += straf;
}
/** Siege, Bilanz, weniger Strafbiere (nur Flunkyball), Treffer, Los. Gleiche Reihenfolge wie privat.start_ko. */
const sortiere = (z: Zeile[]) => z.sort((a, b) => b.s - a.s || b.d - a.d || a.f - b.f || b.c - a.c || a.los - b.los);

export function gruppenTabelle(teams: Team[], spiele: Spiel[]): Zeile[] {
  return sortiere(teams.map((t) => {
    const z: Zeile = { key: t.id, name: t.name, zusatz: ((z) => (z === t.name ? undefined : z))([t.spieler1, t.spieler2].filter(Boolean).join(" & ")), sp: 0, s: 0, d: 0, c: 0, f: 0, los: t.los };
    for (const g of spiele) {
      if (g.phase !== "gruppe" || g.becher_a === null || g.becher_b === null) continue;
      if (g.team_a === t.id) addiere(z, g.becher_a, g.becher_b, g.straf_a ?? 0);
      if (g.team_b === t.id) addiere(z, g.becher_b, g.becher_a, g.straf_b ?? 0);
    }
    return z;
  }));
}

export function bestenliste(teams: Team[], spiele: Spiel[]): Zeile[] {
  const personen = new Map<string, Zeile>();
  const team = new Map(teams.map((t) => [t.id, t]));
  for (const g of spiele) {
    if (g.becher_a === null || g.becher_b === null) continue;
    for (const [id, eigen, fremd] of [[g.team_a, g.becher_a, g.becher_b], [g.team_b, g.becher_b, g.becher_a]] as const) {
      const t = team.get(id ?? "");
      if (!t) continue;
      for (const name of [t.spieler1.trim(), t.spieler2.trim()].filter(Boolean)) {
        const key = name.toLowerCase();
        const z = personen.get(key) ?? { key, name, sp: 0, s: 0, d: 0, c: 0, f: 0, los: 0 };
        addiere(z, eigen, fremd);
        personen.set(key, z);
      }
    }
  }
  return sortiere([...personen.values()]);
}

export type Spielart = "beerpong" | "flunkyball";
export const SPIELNAME: Record<Spielart, string> = { beerpong: "Beerpong", flunkyball: "Flunkyball" };
/** Silvester ist Beerpong, Camping und Herbst sind Flunkyball. */
export const spielFuerGt = (gt: string): Spielart => (gt.endsWith("-3") ? "beerpong" : "flunkyball");

export function rundenName(g: Spiel, ko: Spiel[]) {
  const letzte = Math.max(...ko.map((x) => x.runde));
  if (g.position === 0) return "Spiel um Platz 3";
  return g.runde === letzte ? "Finale" : g.runde === letzte - 1 ? "Halbfinale" : "Viertelfinale";
}
