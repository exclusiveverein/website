"use client";
import { useState } from "react";
import { ErgebnisDialog } from "@/components/ergebnis-dialog";
import { Rangliste } from "@/components/rangliste";
import { Turnierbaum } from "@/components/turnierbaum";
import { Verlauf } from "@/components/verlauf";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, inputClass } from "@/components/ui/input";
import { format, gruppenName, teamsAusToepfen, vorschauBaum } from "@/lib/format";
import type { Spiel, Team } from "@/lib/supabase";
import { gruppenTabelle } from "@/lib/turnier";
import { useTurniere } from "@/lib/use-turniere";
import { cn } from "@/lib/utils";

const zerlege = (s: string) => s.split(/[\n,;]+/).map((n) => n.trim()).filter(Boolean);
const dauer = (spiele: number, tische: number) => { const m = Math.ceil(spiele / tische) * 15; return `${m >= 60 ? `${Math.floor(m / 60)} h ` : ""}${m % 60 ? `${m % 60} min` : ""}`.trim(); };

export function Auslosung({ daten, wahl, setWahl }: { daten: ReturnType<typeof useTurniere>; wahl: string; setWahl: (id: string) => void }) {
  const { turniere, teams, spiele, meldung, setMeldung, offen } = daten;
  const [topf1, setTopf1] = useState("");
  const [topf2, setTopf2] = useState("");
  const [tische, setTische] = useState(2);
  const [titel, setTitel] = useState("Silvester 2026");
  const [spiel, setSpiel] = useState<Spiel | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [sicher, setSicher] = useState(false);

  const t1 = zerlege(topf1), t2 = zerlege(topf2);
  const anzahl = teamsAusToepfen(t1.length, t2.length);
  const f = format(anzahl);
  const gueltig = t1.length > 0 && t2.length > 0 && t1.length + t2.length >= 4 && t1.length + t2.length <= 32;

  const t = turniere.find((x) => x.id === wahl) ?? turniere[0];
  const meine = teams.filter((x) => x.turnier_id === t?.id);
  const partien = spiele.filter((s) => s.turnier_id === t?.id);
  const name = (id: string | null) => teams.find((x) => x.id === id)?.name ?? id ?? "offen";
  const laufend = t && t.status !== "fertig";

  async function losen() {
    if (laufend && !sicher) { setSicher(true); return; }
    setSicher(false);
    setLaeuft(true);
    const a = await offen("losen_toepfe", { name: titel, tische, topf1: t1, topf2: t2 });
    setLaeuft(false);
    if (a?.id) { setWahl(a.id); setTopf1(""); setTopf2(""); document.getElementById("turnier")?.scrollIntoView({ behavior: "smooth" }); }
  }

  return (
    <>
      {meldung && !spiel && <p role="alert" className="kante kante-s brand mb-4 p-3 font-semibold text-white">{meldung}</p>}

      {t && (
        <div id="turnier">
          <Card title={(t.name === "Beerpong" || t.name === "Bier-Pong") ? `Turnier vom ${new Date(t.created_at).toLocaleDateString("de-DE")}` : t.name}>
            {turniere.length > 1 && <select aria-label="Turnier" className={`${inputClass} mb-3`} value={t.id} onChange={(e) => setWahl(e.target.value)}>{turniere.map((x) => <option key={x.id} value={x.id}>{x.name} ({new Date(x.created_at).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })})</option>)}</select>}
            <Teamnamen teams={meine} gesperrt={t.status === "fertig"} umbenennen={(id, n) => offen("team_name", { team_id: id, name: n })} />
          </Card>
          {t.status === "gruppen" && (
            <>
              <div className="grid gap-x-3 [grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))]">
                {[...new Set(meine.flatMap((m) => (m.gruppe ? [m.gruppe] : [])))].sort().map((g) => (
                  <Card key={g} title={gruppenName(g)}>
                    <Rangliste zeilen={gruppenTabelle(meine.filter((m) => m.gruppe === g), partien)} weiter={t.weiter ?? 0} />
                    <ul className="mt-3">
                      {partien.filter((s) => s.phase === "gruppe" && s.gruppe === g).sort((a, b) => a.reihenfolge - b.reihenfolge).map((s) => (
                        <li key={s.id}>
                          <button type="button" onClick={() => { setMeldung(""); setSpiel(s); }} className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-border py-2 text-left text-sm">
                            <span className={cn(s.becher_a !== null && s.becher_a > s.becher_b! && "font-bold")}>{name(s.team_a)}</span>
                            <span className="text-center tabular-nums">{s.becher_a === null ? (s.tisch ? <span className="text-primary">Tisch {s.tisch}</span> : "–") : `${s.becher_a} : ${s.becher_b}`}</span>
                            <span className={cn("text-right", s.becher_b !== null && s.becher_b > s.becher_a! && "font-bold")}>{name(s.team_b)}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </Card>
                ))}
              </div>
              <Card title="Turnierbaum (startet nach der Gruppenphase)">
                <p className="mb-2 text-sm text-muted">Markierte Plätze kommen weiter. Sobald das letzte Gruppenspiel eingetragen ist, entsteht der Baum automatisch.</p>
                <Turnierbaum spiele={vorschauBaum(format(meine.length)) as Spiel[]} name={(id) => id ?? "offen"} />
              </Card>
            </>
          )}
          {(t.status === "ko" || t.status === "fertig") && (
            <Card title="Turnierbaum"><Turnierbaum spiele={partien} name={name} waehle={(g) => { setMeldung(""); setSpiel(g); }} /></Card>
          )}
          <Verlauf turnierId={t.id} />
        </div>
      )}
      <Card id="auslosen" title={t ? "Neues Turnier auslosen" : "Auslosung aus zwei Töpfen"}>
        <p className="mb-3 text-muted">Je eine Person aus Topf 1 und Topf 2 bilden ein Team. Bleiben in einem Topf Personen übrig, werden sie untereinander gelost.</p>
        <label className="mb-3 grid gap-1 font-semibold">Turniername<Input value={titel} maxLength={60} onChange={(e) => setTitel(e.target.value)} className="font-normal" /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          {([["Topf 1", topf1, setTopf1, t1.length], ["Topf 2", topf2, setTopf2, t2.length]] as const).map(([titel, wert, setzen, n]) => (
            <label key={titel} className="grid gap-1 font-semibold">
              <span className="flex justify-between">{titel}<span className="font-normal text-muted">{n} Personen</span></span>
              <textarea value={wert} onChange={(e) => { setzen(e.target.value); setSicher(false); }} placeholder="Ein Name pro Zeile" className="min-h-40 border-b-2 border-border bg-foreground/[.04] p-3 outline-none focus:border-primary font-normal" />
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select aria-label="Tische" value={tische} onChange={(e) => setTische(Number(e.target.value))} className={inputClass}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} Tisch{n > 1 ? "e" : ""}</option>)}</select>
          <Button disabled={laeuft || !gueltig} onClick={losen}>{laeuft ? "Lost …" : sicher ? "Wirklich neu auslosen?" : `${anzahl || 0} Teams auslosen`}</Button>
          {sicher && <Button variant="outline" onClick={() => setSicher(false)}>Abbrechen</Button>}
        </div>
        {sicher && <p className="mt-2 text-sm text-muted">„{t?.name}“ läuft noch. Ein neues Turnier ersetzt es nicht, das alte bleibt gespeichert.</p>}
        {t1.length + t2.length > 0 && (
          <p className="mt-3 kante kante-s bg-foreground/[.05] p-3 text-sm">
            {!gueltig ? (t1.length + t2.length > 32 ? "Höchstens 32 Personen." : "Mindestens 4 Personen, in beiden Töpfen jemand.")
              : <>
                  <b>{anzahl} Teams</b>{t1.length !== t2.length && ` (${Math.abs(t1.length - t2.length)} ${Math.abs(t1.length - t2.length) === 1 ? "Person" : "Personen"} ohne Partner aus dem anderen Topf${(Math.abs(t1.length - t2.length)) % 2 ? ", eine spielt allein" : ""})`} ·{" "}
                  {f.gruppen ? `${f.gruppen} ${f.gruppen === 1 ? "Gruppe" : "Gruppen"} (${f.groessen.join(" + ")}), ${f.gruppenspiele} Gruppenspiele, dann ${f.koSpiele} K.-o.-Spiele` : "direkt ein Finale"}
                  {" "}· ca. {dauer(f.gruppenspiele + f.koSpiele, tische)} bei {tische} Tisch{tische > 1 ? "en" : ""}
                </>}
          </p>
        )}
      </Card>
      {spiel && <ErgebnisDialog spiel={spiel} name={name} meldung={meldung} schliessen={() => setSpiel(null)} speichern={async (a, b) => { if (await offen("ergebnis", { spiel_id: spiel.id, a, b })) setSpiel(null); }} />}
    </>
  );
}

function Teamnamen({ teams, gesperrt, umbenennen }: { teams: Team[]; gesperrt: boolean; umbenennen: (id: string, name: string) => Promise<unknown> }) {
  const [entwurf, setEntwurf] = useState<Record<string, string>>({});
  return (
    <div>
      <h3 className="mb-1 font-semibold">Teams{!gesperrt && " · gebt euch einen Namen"}</h3>
      <ul className="grid gap-x-4 sm:grid-cols-2">
        {teams.map((m) => {
          const wert = entwurf[m.id] ?? m.name;
          const geaendert = wert.trim() !== m.name && wert.trim() !== "";
          return (
            <li key={m.id} className="border-t border-border py-2">
              <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (!geaendert) return; await umbenennen(m.id, wert.trim()); setEntwurf((d) => { const n = { ...d }; delete n[m.id]; return n; }); }}>
                <Input aria-label={`Teamname für ${[m.spieler1, m.spieler2].filter(Boolean).join(" und ")}`} value={wert} maxLength={40} disabled={gesperrt} onChange={(e) => setEntwurf((d) => ({ ...d, [m.id]: e.target.value }))} className="flex-1" />
                {geaendert && <Button size="sm" className="h-10">Speichern</Button>}
              </form>
              <small className="text-muted">{[m.spieler1, m.spieler2].filter(Boolean).join(" & ")}{m.gruppe ? ` · ${gruppenName(m.gruppe)}` : ""}</small>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
