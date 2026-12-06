"use client";
import { useEffect, useState } from "react";
import { Auslosung } from "@/components/auslosung";
import { ErgebnisDialog } from "@/components/ergebnis-dialog";
import { Regeln } from "@/components/regeln";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Spiel } from "@/lib/supabase";
import { rundenName } from "@/lib/turnier";
import { useTurniere } from "@/lib/use-turniere";

const TABS = { turnier: "Turnier", plan: "Spielplan", regeln: "Regeln" } as const;
type Tab = keyof typeof TABS;
const raster = "grid gap-x-3 [grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))]";

/** Beerpong-Bereich auf der Startseite: Auslosung, Turnier, Spielplan, Regeln. */
export function Beerpong() {
  const daten = useTurniere();
  const { geladen, turniere, teams, spiele, meldung, setMeldung, offen } = daten;
  const [wahl, setWahl] = useState("");
  const [tab, setTab] = useState<Tab>("turnier");
  const [spiel, setSpiel] = useState<Spiel | null>(null);

  useEffect(() => {
    const t = setTimeout(() => { if (location.hash === "#regeln") setTab("regeln"); }, 0);
    return () => clearTimeout(t);
  }, []);

  const t = turniere.find((x) => x.id === wahl) ?? turniere.find((x) => x.name.startsWith("Silvester 2026")) ?? turniere[0];
  const auswahl = t?.id ?? "";
  const partien = spiele.filter((x) => x.turnier_id === t?.id);
  const ko = partien.filter((g) => g.phase === "ko");
  const name = (id: string | null) => teams.find((x) => x.id === id)?.name ?? "offen";

  function waehle(k: Tab) {
    setTab(k);
    history.replaceState(null, "", k === "regeln" ? "#regeln" : location.pathname);
  }

  const partie = (g: Spiel) => {
    const fertig = g.becher_a !== null;
    const spielbar = g.team_a && g.team_b && (g.phase === "ko" || t?.status === "gruppen");
    const seiten = [[g.team_a, g.becher_a, g.becher_b], [g.team_b, g.becher_b, g.becher_a]] as const;
    return (
      <div key={g.id} className="grid grid-cols-[1fr_auto] gap-x-3 border-b border-border py-2">
        <div className="col-span-2 text-xs font-semibold text-primary">
          {g.phase === "ko" ? rundenName(g, ko) : `Gruppe ${"ABCD"[(g.gruppe ?? 1) - 1]}`}{!fertig && g.tisch ? ` · Tisch ${g.tisch}` : ""}
        </div>
        {seiten.map(([id, eigen, fremd], i) => (
          <div key={i} className="contents"><span className={fertig && eigen! > fremd! ? "font-bold" : ""}>{name(id)}</span><b className="tabular-nums">{eigen ?? "–"}</b></div>
        ))}
        {spielbar && <Button variant="outline" size="sm" className="col-span-2 mt-1 justify-self-start" onClick={() => { setMeldung(""); setSpiel(g); }}>{fertig ? "Korrigieren" : "Ergebnis eintragen"}</Button>}
      </div>
    );
  };
  const liste = (titel: string, g: Spiel[]) => <Card title={titel}>{g.length ? g.map(partie) : <p className="text-muted">Nichts offen.</p>}</Card>;

  function plan() {
    if (!t) return <Card title="Noch kein Turnier">Unter „Turnier“ Namen in die Töpfe eintragen und auslosen.</Card>;
    const offene = partien.filter((g) => g.becher_a === null && g.team_a && g.team_b).sort((a, b) => a.reihenfolge - b.reihenfolge);
    return (
      <>
        <div className={raster}>
          {liste("Jetzt an den Tischen", offene.filter((g) => g.tisch).sort((a, b) => a.tisch! - b.tisch!))}
          {liste("Als Nächstes", offene.filter((g) => !g.tisch))}
        </div>
      </>
    );
  }

  return (
    <div>
      <div role="tablist" className="sticky top-[63px] z-20 -mx-4 mb-4 grid grid-cols-3 gap-1 bg-background/95 px-4 py-2 backdrop-blur md:static md:mx-0 md:flex md:bg-transparent md:px-0 md:py-0">
        {(Object.keys(TABS) as Tab[]).map((k) => <Button key={k} role="tab" aria-selected={tab === k} size="sm" variant={tab === k ? "default" : "outline"} onClick={() => waehle(k)}>{TABS[k]}</Button>)}
      </div>
      {meldung && !spiel && <p role="alert" className="kante kante-s brand mb-4 p-3 font-semibold text-white">{meldung}</p>}
      {!geladen && tab !== "regeln" ? <p className="py-10 text-center text-muted">Lädt Turnierdaten …</p>
        : tab === "turnier" ? <Auslosung daten={daten} wahl={auswahl} setWahl={setWahl} />
        : tab === "regeln" ? <Regeln />
        : plan()}
      {spiel && <ErgebnisDialog spiel={spiel} name={name} meldung={meldung} schliessen={() => setSpiel(null)} speichern={async (a, b) => { if (await offen("ergebnis", { spiel_id: spiel.id, a, b })) setSpiel(null); }} />}
    </div>
  );
}
