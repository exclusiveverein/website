"use client";
import { useEffect, useState } from "react";
import { Auslosung } from "@/components/auslosung";
import { ErgebnisDialog } from "@/components/ergebnis-dialog";
import { Rangliste } from "@/components/rangliste";
import { Regeln } from "@/components/regeln";
import { Turnierbaum } from "@/components/turnierbaum";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Spiel } from "@/lib/supabase";
import { gruppenTabelle, rundenName } from "@/lib/turnier";
import { useTurniere } from "@/lib/use-turniere";

const TABS = { turnier: "Turnier", plan: "Spielplan", regeln: "Regeln & Wertung", beamer: "Beamer" } as const;
type Tab = keyof typeof TABS;
const raster = "grid gap-x-3 [grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))]";

/** Beerpong-Bereich auf der Startseite: Auslosung, Turnier, Spielplan, Regeln, Beamer. */
export function Beerpong() {
  const daten = useTurniere();
  const { geladen, turniere, teams, spiele, meldung, setMeldung, offen } = daten;
  const [wahl, setWahl] = useState("");
  const [tab, setTab] = useState<Tab>("turnier");
  const [spiel, setSpiel] = useState<Spiel | null>(null);

  useEffect(() => {
    const t = setTimeout(() => { if (location.hash === "#beamer") setTab("beamer"); if (location.hash === "#regeln") setTab("regeln"); }, 0);
    return () => clearTimeout(t);
  }, []);

  const t = turniere.find((x) => x.id === wahl) ?? turniere.find((x) => x.name.startsWith("Silvester 2026")) ?? turniere[0];
  const auswahl = t?.id ?? "";
  const meine = teams.filter((x) => x.turnier_id === t?.id);
  const partien = spiele.filter((x) => x.turnier_id === t?.id);
  const ko = partien.filter((g) => g.phase === "ko");
  const name = (id: string | null) => teams.find((x) => x.id === id)?.name ?? "offen";
  const beamer = tab === "beamer";

  function waehle(k: Tab) {
    setTab(k);
    history.replaceState(null, "", k === "beamer" || k === "regeln" ? `#${k}` : location.pathname);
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
        {spielbar && !beamer && <Button variant="outline" size="sm" className="col-span-2 mt-1 justify-self-start" onClick={() => { setMeldung(""); setSpiel(g); }}>{fertig ? "Korrigieren" : "Ergebnis eintragen"}</Button>}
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
          {liste("Als Nächstes", beamer ? offene.filter((g) => !g.tisch).slice(0, 4) : offene.filter((g) => !g.tisch))}
        </div>
        {beamer && t.status === "gruppen" && (
          <div className={raster}>
            {[...new Set(meine.flatMap((m) => (m.gruppe ? [m.gruppe] : [])))].sort().map((n) => <Card key={n} title={`Gruppe ${"ABCD"[n - 1]}`}><Rangliste zeilen={gruppenTabelle(meine.filter((m) => m.gruppe === n), partien)} weiter={t.weiter ?? 0} /></Card>)}
          </div>
        )}
        {beamer && ko.length > 0 && <Card title="Turnierbaum"><Turnierbaum spiele={ko} name={name} /></Card>}
      </>
    );
  }

  return (
    <div className={beamer ? "fixed inset-0 z-40 overflow-auto bg-background p-4 text-2xl" : ""}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {beamer ? (
          <>
            <p className="breit mr-auto text-3xl">Beerpong{t ? ` · ${t.name}` : ""}</p>
            <Button size="sm" onClick={() => waehle("plan")}>Beamer beenden</Button>
          </>
        ) : (Object.keys(TABS) as Tab[]).map((k) => <Button key={k} size="sm" variant={tab === k ? "default" : "outline"} onClick={() => waehle(k)}>{TABS[k]}</Button>)}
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
