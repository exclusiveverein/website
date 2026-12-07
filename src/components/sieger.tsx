"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";
import { useTurniere } from "@/lib/use-turniere";

type Eintrag = { key: string; datum: string; treffen: string; sieger: string; modus?: string | null; spiel?: string };
const MODUS: Record<string, string> = { gruppe: "Gruppenturnier", solo: "Soloturnier" };
const jahr = (d: string) => new Date(d).getFullYear();

/** Personen eines Sieger-Eintrags: „Team (A & B)“, „A & B“, „A, B“ oder „A“. Groß- und Kleinschreibung zählt nicht, „Marc1“ und „Marc2“ bleiben verschieden. */
function personen(sieger: string) {
  const klammer = sieger.match(/\(([^)]*)\)\s*$/);
  return (klammer ? klammer[1] : sieger).split(/[&,]/).map((x) => x.trim()).filter(Boolean);
}

type Zeile = { name: string; flunkyball: number; beerpong: number; gesamt: number };

/** Rangliste aller Sieger über beide Spiele, gleiche Anzahl teilt sich den Platz. */
function Rangliste({ flunkyball, beerpong }: { flunkyball: Eintrag[]; beerpong: Eintrag[] }) {
  const [alle, setAlle] = useState(false);
  const zaehler = new Map<string, Zeile>();
  for (const [spiel, liste] of [["flunkyball", flunkyball], ["beerpong", beerpong]] as const) {
    for (const e of liste) for (const n of personen(e.sieger)) {
      const k = n.toLowerCase();
      const z = zaehler.get(k) ?? { name: n, flunkyball: 0, beerpong: 0, gesamt: 0 };
      z[spiel]++; z.gesamt++; zaehler.set(k, z);
    }
  }
  const zeilen = [...zaehler.values()].sort((a, b) => b.gesamt - a.gesamt || b.flunkyball - a.flunkyball || a.name.localeCompare(b.name, "de"));
  if (!zeilen.length) return null;
  const platz = (i: number) => zeilen.findIndex((z) => z.gesamt === zeilen[i].gesamt) + 1;
  const sichtbar = alle ? zeilen : zeilen.slice(0, 10);
  return (
    <div className="kante bg-card p-5 md:col-span-2">
      <h3 className="breit text-2xl">Rangliste</h3>
      <p className="mt-1 text-sm text-muted">Wie oft jemand gewonnen hat. Bei Teams zählt jeder Name, getrennt mit „&“ oder Komma.</p>
      <table className="mt-4 w-full text-left">
        <thead className="text-xs text-muted">
          <tr><th className="w-10 py-1 font-semibold">#</th><th className="py-1 font-semibold">Name</th><th className="py-1 text-right font-semibold">Flunkyball</th><th className="py-1 text-right font-semibold">Beerpong</th><th className="py-1 pl-3 text-right font-semibold">Gesamt</th></tr>
        </thead>
        <tbody>
          {sichtbar.map((z, i) => (
            <tr key={z.name} className="border-t border-border">
              <td className="breit py-2 tabular-nums text-primary">{platz(i)}</td>
              <td className={i < 3 ? "py-2 font-bold" : "py-2"}>{z.name}</td>
              <td className="py-2 text-right tabular-nums">{z.flunkyball || "–"}</td>
              <td className="py-2 text-right tabular-nums">{z.beerpong || "–"}</td>
              <td className="breit py-2 pl-3 text-right tabular-nums">{z.gesamt}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {zeilen.length > 10 && <Button size="sm" variant="outline" className="mt-3" onClick={() => setAlle(!alle)}>{alle ? "Weniger zeigen" : `Alle ${zeilen.length} zeigen`}</Button>}
    </div>
  );
}

function Liste({ titel, eintraege, leer }: { titel: string; eintraege: Eintrag[]; leer: string }) {
  return (
    <div className="kante bg-card p-5">
      <h3 className="breit text-2xl">{titel}</h3>
      {!eintraege.length ? <p className="mt-3 text-muted">{leer}</p> : (
        <ol className="mt-4">
          {eintraege.map((e, i) => (
            <li key={e.key} className="grid grid-cols-[3.5rem_1fr] items-baseline gap-3 border-t border-border py-2.5">
              <span className="breit tabular-nums text-primary">{jahr(e.datum)}</span>
              <span><b className={i === 0 ? "text-lg" : ""}>{e.sieger}</b>{(e.treffen || e.modus) && <small className="block text-muted">{[e.modus && MODUS[e.modus], e.treffen].filter(Boolean).join(", ")}</small>}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Ewige Sieger aus der Siegerliste, dazu automatisch die Sieger beendeter Turniere je Spiel. */
export function Sieger() {
  const { turniere, teams, spiele } = useTurniere();
  const [liste, setListe] = useState<Tables<"sieger">[]>([]);
  useEffect(() => { db.from("sieger").select("*").order("datum", { ascending: false }).then(({ data }) => setListe(data ?? [])); }, []);

  const name = (id: string | null) => teams.find((x) => x.id === id)?.name ?? "";
  const ausTurnieren: Eintrag[] = turniere.filter((t) => t.status === "fertig").flatMap((t) => {
    const ko = spiele.filter((s) => s.turnier_id === t.id && s.phase === "ko");
    const f = ko.sort((a, b) => b.runde - a.runde || b.position - a.position)[0];
    if (!f || f.becher_a === null || f.becher_b === null) return [];
    const team = teams.find((x) => x.id === ((f.becher_a ?? 0) > (f.becher_b ?? 0) ? f.team_a : f.team_b));
    const leute = [team?.spieler1, team?.spieler2].filter(Boolean).join(" & ");
    return [{ key: t.id, datum: t.created_at, treffen: t.name, sieger: team && team.name !== leute ? `${team.name} (${leute})` : name(team?.id ?? null), spiel: t.spiel }];
  });
  const art = (w: string) => liste.filter((s) => s.wettbewerb.toLowerCase() === w).map((s) => ({ key: s.id, datum: s.datum, treffen: s.treffen, sieger: s.sieger, modus: s.modus }));
  const beerpong = [...ausTurnieren.filter((e) => e.spiel === "beerpong"), ...art("beerpong")].sort((a, b) => b.datum.localeCompare(a.datum));
  const flunkyball = [...ausTurnieren.filter((e) => e.spiel === "flunkyball").map((e) => ({ ...e, modus: "gruppe" })), ...art("flunkyball")].sort((a, b) => b.datum.localeCompare(a.datum));

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Liste titel="Flunkyball" eintraege={flunkyball} leer="Noch keine Sieger eingetragen." />
      <Liste titel="Beerpong" eintraege={beerpong} leer="Silvester 2026 ist unser erstes Beerpong-Turnier überhaupt. Am 01.01.2027 wird hier der erste Titel eingetragen." />
      <Rangliste flunkyball={flunkyball} beerpong={beerpong} />
    </div>
  );
}
