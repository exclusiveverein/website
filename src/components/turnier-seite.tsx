"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { TurnierAnsicht } from "@/components/auslosung";
import { ErgebnisDialog } from "@/components/ergebnis-dialog";
import { Flunkyball } from "@/components/flunkyball";
import { Regeln } from "@/components/regeln";
import { Becherwurf } from "@/components/spiele/becherwurf";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Spiel } from "@/lib/supabase";
import { gtTitel } from "@/lib/termine";
import { rundenName, SPIELNAME } from "@/lib/turnier";
import { useTurniere } from "@/lib/use-turniere";

const TABS = { turnier: "Turnier", plan: "Spielplan", regeln: "Regeln" } as const;
type Tab = keyof typeof TABS;
const raster = "grid gap-x-3 [grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))]";

/** Eigene Seite je Turnier (/turnier/?id=…): Turnier, Spielplan, Regeln des jeweiligen Spiels. */
export function TurnierSeite() {
  const daten = useTurniere();
  const { geladen, turniere, teams, spiele, meldung, setMeldung, offen } = daten;
  const [id, setId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("turnier");
  const [spiel, setSpiel] = useState<Spiel | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const p = new URLSearchParams(location.search).get("id");
      if (!p) { location.replace(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/turniere/`); return; }
      setId(p);
      if (location.hash === "#regeln") setTab("regeln");
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const t = turniere.find((x) => x.id === id);
  const flunky = t?.spiel === "flunkyball";
  const feld = flunky ? "Feld" : "Tisch";
  const partien = spiele.filter((x) => x.turnier_id === t?.id);
  const ko = partien.filter((g) => g.phase === "ko");
  const name = (tid: string | null) => teams.find((x) => x.id === tid)?.name ?? "offen";

  useEffect(() => { if (t) document.title = `${t.name} – Exclusive. e.V.`; }, [t]);

  function waehle(k: Tab) {
    setTab(k);
    history.replaceState(null, "", `${location.pathname}${location.search}${k === "regeln" ? "#regeln" : ""}`);
  }

  const partie = (g: Spiel) => {
    const fertig = g.becher_a !== null;
    const spielbar = g.team_a && g.team_b && (g.phase === "ko" || t?.status === "gruppen");
    const seiten = [[g.team_a, g.becher_a, g.becher_b, g.straf_a], [g.team_b, g.becher_b, g.becher_a, g.straf_b]] as const;
    return (
      <div key={g.id} className="grid grid-cols-[1fr_auto] gap-x-3 border-b border-border py-2">
        <div className="col-span-2 text-xs font-semibold text-primary">
          {g.phase === "ko" ? rundenName(g, ko) : `Gruppe ${"ABCD"[(g.gruppe ?? 1) - 1]}`}{!fertig && g.tisch ? ` · ${feld} ${g.tisch}` : ""}
        </div>
        {seiten.map(([tid, eigen, fremd, straf], i) => (
          <div key={i} className="contents"><span className={fertig && eigen! > fremd! ? "font-bold" : ""}>{name(tid)}</span><b className="tabular-nums">{flunky ? (fertig ? `${straf ?? 0} SB` : "–") : eigen ?? "–"}</b></div>
        ))}
        {spielbar && <Button variant="outline" size="sm" className="col-span-2 mt-1 justify-self-start" onClick={() => { setMeldung(""); setSpiel(g); }}>{fertig ? "Korrigieren" : "Ergebnis eintragen"}</Button>}
      </div>
    );
  };
  const liste = (titel: string, g: Spiel[]) => <Card title={titel}>{g.length ? g.map(partie) : <p className="text-muted">Nichts offen.</p>}</Card>;

  if (!id || !geladen) return <p className="py-16 text-center text-muted">Lädt Turnier …</p>;
  if (!t) return (
    <div className="py-10">
      <h1 className="breit text-3xl">Turnier nicht gefunden</h1>
      <p className="mt-2 text-muted">Vielleicht wurde es gelöscht. Alle Turniere stehen in der Übersicht.</p>
      <Link href="/turniere" className="mt-4 inline-block font-semibold text-primary underline underline-offset-4">Zu allen Turnieren</Link>
    </div>
  );

  const offene = partien.filter((g) => g.becher_a === null && g.team_a && g.team_b).sort((a, b) => a.reihenfolge - b.reihenfolge);
  const info = gtTitel(t.gt);
  return (
    <div>
      <Link href="/turniere" className="text-sm font-semibold text-primary underline underline-offset-4">Alle Turniere</Link>
      <h1 className="breit mb-1 mt-2 text-4xl">{t.name}</h1>
      <p className="mb-6 text-muted">{SPIELNAME[t.spiel]}{info ? ` · ${info.ort}` : ""} · {t.status === "fertig" ? "beendet" : t.status === "ko" ? "K.-o.-Runde" : "Gruppenphase"}</p>
      <div role="tablist" className="sticky top-[63px] z-20 -mx-4 mb-4 grid grid-cols-3 gap-1 bg-background/95 px-4 py-2 backdrop-blur md:static md:mx-0 md:flex md:bg-transparent md:px-0 md:py-0">
        {(Object.keys(TABS) as Tab[]).map((k) => <Button key={k} role="tab" aria-selected={tab === k} size="sm" variant={tab === k ? "default" : "outline"} onClick={() => waehle(k)}>{TABS[k]}</Button>)}
      </div>
      {meldung && !spiel && <p role="alert" className="kante kante-s brand mb-4 p-3 font-semibold text-white">{meldung}</p>}
      {tab === "turnier" ? <TurnierAnsicht daten={daten} t={t} />
        : tab === "regeln" ? (flunky ? <Flunkyball /> : <Regeln />)
        : (
          <div className={raster}>
            {liste(`Jetzt an den ${flunky ? "Feldern" : "Tischen"}`, offene.filter((g) => g.tisch).sort((a, b) => a.tisch! - b.tisch!))}
            {liste("Als Nächstes", offene.filter((g) => !g.tisch))}
          </div>
        )}
      {spiel && <ErgebnisDialog spiel={spiel} name={name} meldung={meldung} flunky={flunky} schliessen={() => setSpiel(null)}
        speichern={async (a, b, straf) => { if (await offen("ergebnis", { spiel_id: spiel.id, a, b, ...straf })) setSpiel(null); }} />}
      {!flunky && (
        <section className="kante mt-10 max-w-xl bg-card p-5" aria-labelledby="wurf-titel">
          <h2 id="wurf-titel" className="breit text-xl">Zum Aufwärmen: Becherwurf</h2>
          <p className="mb-4 mt-1 text-sm text-muted">Erst Richtung stoppen, dann Kraft. Alle zehn Becher mit möglichst wenigen Würfen. Der Rekord bleibt auf deinem Gerät.</p>
          <Becherwurf />
        </section>
      )}
    </div>
  );
}
