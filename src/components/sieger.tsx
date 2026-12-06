"use client";
import { useEffect, useState } from "react";
import { Rangliste } from "@/components/rangliste";
import { db } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";
import { bestenliste } from "@/lib/turnier";
import { useTurniere } from "@/lib/use-turniere";

type Eintrag = { key: string; datum: string; treffen: string; sieger: string };
const jahr = (d: string) => new Date(d).getFullYear();

function Liste({ titel, eintraege, leer }: { titel: string; eintraege: Eintrag[]; leer: string }) {
  return (
    <div className="kante bg-card p-5">
      <h3 className="breit text-2xl">{titel}</h3>
      {!eintraege.length ? <p className="mt-3 text-muted">{leer}</p> : (
        <ol className="mt-4">
          {eintraege.map((e, i) => (
            <li key={e.key} className="grid grid-cols-[3.5rem_1fr] items-baseline gap-3 border-t border-border py-2.5">
              <span className="breit tabular-nums text-primary">{jahr(e.datum)}</span>
              <span><b className={i === 0 ? "text-lg" : ""}>{e.sieger}</b>{e.treffen && <small className="block text-muted">{e.treffen}</small>}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Ewige Sieger: Flunkyball aus der Siegerliste, Beerpong zusaetzlich automatisch aus beendeten Turnieren. */
export function Sieger() {
  const { turniere, teams, spiele } = useTurniere();
  const [liste, setListe] = useState<Tables<"sieger">[]>([]);
  useEffect(() => { db.from("sieger").select("*").order("datum", { ascending: false }).then(({ data }) => setListe(data ?? [])); }, []);

  const echt = turniere.filter((t) => !t.name.startsWith("TEST"));
  const name = (id: string | null) => teams.find((x) => x.id === id)?.name ?? "";
  const ausTurnieren: Eintrag[] = echt.filter((t) => t.status === "fertig").flatMap((t) => {
    const ko = spiele.filter((s) => s.turnier_id === t.id && s.phase === "ko");
    const f = ko.sort((a, b) => b.runde - a.runde || b.position - a.position)[0];
    if (!f || f.becher_a === null || f.becher_b === null) return [];
    const team = teams.find((x) => x.id === ((f.becher_a ?? 0) > (f.becher_b ?? 0) ? f.team_a : f.team_b));
    const leute = [team?.spieler1, team?.spieler2].filter(Boolean).join(" & ");
    return [{ key: t.id, datum: t.created_at, treffen: t.name, sieger: team && team.name !== leute ? `${team.name} (${leute})` : name(team?.id ?? null) }];
  });
  const art = (w: string) => liste.filter((s) => s.wettbewerb.toLowerCase() === w).map((s) => ({ key: s.id, datum: s.datum, treffen: s.treffen, sieger: s.sieger }));
  const beerpong = [...ausTurnieren, ...art("beerpong")].sort((a, b) => b.datum.localeCompare(a.datum));
  const ids = new Set(echt.map((t) => t.id));
  const rang = bestenliste(teams, spiele.filter((s) => ids.has(s.turnier_id)));

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Liste titel="Flunkyball" eintraege={art("flunkyball")} leer="Noch keine Sieger eingetragen." />
      <Liste titel="Beerpong" eintraege={beerpong} leer="Der erste Titel wird an Silvester 2026 vergeben." />
      <div className="kante bg-card p-5">
        <h3 className="breit text-2xl">Beerpong-Bestenliste</h3>
        <p className="mb-3 mt-1 text-sm text-muted">Pro Person über alle Turniere: Siege, dann Becherdifferenz.</p>
        <Rangliste zeilen={rang.slice(0, 10)} />
      </div>
    </div>
  );
}
