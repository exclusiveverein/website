"use client";
import { useEffect, useRef, useState } from "react";
import { AuslosungShow } from "@/components/auslosung-show";
import { ErgebnisDialog } from "@/components/ergebnis-dialog";
import { Rangliste } from "@/components/rangliste";
import { Turnierbaum } from "@/components/turnierbaum";
import { Verlauf } from "@/components/verlauf";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, inputClass } from "@/components/ui/input";
import { format, gruppenName, teamsAusToepfen, vorschauBaum } from "@/lib/format";
import type { Spiel, Team, Turnier } from "@/lib/supabase";
import { gruppenTabelle, SPIELNAME, spielFuerGt, type Spielart } from "@/lib/turnier";
import { gtListe, naechstesGt } from "@/lib/termine";
import { db } from "@/lib/supabase";
import { useTurniere } from "@/lib/use-turniere";
import { cn } from "@/lib/utils";

const zerlege = (s: string) => s.split(/[\n,;]+/).map((n) => n.trim()).filter(Boolean);
const dauer = (spiele: number, tische: number) => { const m = Math.ceil(spiele / tische) * 15; return `${m >= 60 ? `${Math.floor(m / 60)} h ` : ""}${m % 60 ? `${m % 60} min` : ""}`.trim(); };

/** Ein Turnier: Teams, Gruppen mit Tabellen, Turnierbaum und Verlauf. Ergebnisse kann jeder eintragen. */
export function TurnierAnsicht({ daten, t }: { daten: ReturnType<typeof useTurniere>; t: Turnier }) {
  const { teams, spiele, meldung, setMeldung, offen } = daten;
  const [spiel, setSpiel] = useState<Spiel | null>(null);
  const [show, setShow] = useState(false);
  const flunky = t.spiel === "flunkyball";
  const meine = teams.filter((x) => x.turnier_id === t.id);
  const partien = spiele.filter((s) => s.turnier_id === t.id);
  const name = (id: string | null) => teams.find((x) => x.id === id)?.name ?? id ?? "offen";
  const ergebnis = (s: Spiel) => s.becher_a === null ? null : flunky ? `${s.straf_a ?? 0} : ${s.straf_b ?? 0}` : `${s.becher_a} : ${s.becher_b}`;

  return (
    <>
      {meldung && !spiel && <p role="alert" className="kante kante-s brand mb-4 p-3 font-semibold text-white">{meldung}</p>}
      <div id="turnier">
        <Card title="Teams">
          <button type="button" onClick={() => setShow(true)} className="mb-2 text-sm font-semibold text-primary underline underline-offset-4">Auslosung nochmal ansehen</button>
          <Teamnamen teams={meine} gesperrt={t.status === "fertig"} umbenennen={(id, n) => offen("team_name", { team_id: id, name: n })} />
        </Card>
        {t.status === "gruppen" && (
          <>
            <div className="grid gap-x-3 [grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))]">
              {[...new Set(meine.flatMap((m) => (m.gruppe ? [m.gruppe] : [])))].sort().map((g) => (
                <Card key={g} title={gruppenName(g)}>
                  <Rangliste zeilen={gruppenTabelle(meine.filter((m) => m.gruppe === g), partien)} weiter={t.weiter ?? 0} flunky={flunky} />
                  {flunky && <p className="mt-1 text-xs text-muted">Bei den Spielen stehen die Strafbiere. Fett ist der Sieger.</p>}
                  <ul className="mt-3">
                    {partien.filter((s) => s.phase === "gruppe" && s.gruppe === g).sort((a, b) => a.reihenfolge - b.reihenfolge).map((s) => (
                      <li key={s.id}>
                        <button type="button" onClick={() => { setMeldung(""); setSpiel(s); }} className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-border py-2 text-left text-sm">
                          <span className={cn(s.becher_a !== null && s.becher_a > s.becher_b! && "font-bold")}>{name(s.team_a)}</span>
                          <span className="text-center tabular-nums">{ergebnis(s) ?? (s.tisch ? <span className="text-primary">{flunky ? "Feld" : "Tisch"} {s.tisch}</span> : "–")}</span>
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
          <Card title="Turnierbaum"><Turnierbaum spiele={partien} name={name} flunky={flunky} waehle={(g) => { setMeldung(""); setSpiel(g); }} /></Card>
        )}
        <Verlauf turnierId={t.id} />
      </div>
      {spiel && <ErgebnisDialog spiel={spiel} name={name} meldung={meldung} flunky={flunky} schliessen={() => setSpiel(null)}
        speichern={async (a, b, straf) => { if (await offen("ergebnis", { spiel_id: spiel.id, a, b, ...straf })) setSpiel(null); }} />}
      {show && <AuslosungShow titel={t.name} teams={meine} fertig={() => setShow(false)} />}
    </>
  );
}

const mischen = <T,>(l: T[]) => l.map((x) => [Math.random(), x] as const).sort((x, y) => x[0] - y[0]).map(([, x]) => x);

/** Alle Namen zufällig auf beide Töpfe verteilen. Wer nicht zusammen spielen soll, landet im selben Topf und kann so kein Team bilden. */
function aufTeilen(alle: string[], getrennt: string[]) {
  const klein = (n: string) => n.toLowerCase();
  const vorhanden = new Map(alle.map((n) => [klein(n), n]));
  const gruppeVon = new Map<string, Set<string>>();
  for (const zeile of getrennt) {
    const leute = zeile.split(/[,;&+]/).map((x) => vorhanden.get(klein(x.trim()))).filter((x): x is string => !!x);
    if (leute.length < 2) continue;
    const gesamt = new Set<string>(leute.flatMap((n) => [...(gruppeVon.get(n) ?? [n])]));
    for (const n of gesamt) gruppeVon.set(n, gesamt);
  }
  const gruppen = [...new Set(alle.map((n) => gruppeVon.get(n) ?? new Set([n])))].map((g) => [...g]);
  const a: string[] = [], b: string[] = [];
  for (const g of mischen(gruppen).sort((x, y) => y.length - x.length)) {
    const ziel = a.length < b.length ? a : b.length < a.length ? b : mischen([a, b])[0];
    ziel.push(...g);
  }
  const zuGross = gruppen.find((g) => g.length > Math.ceil(alle.length / 2));
  const hinweis = zuGross ? `„${zuGross.join(", ")}“ sind mehr als die Hälfte, da lassen sich Teams untereinander nicht ganz vermeiden.`
    : Math.abs(a.length - b.length) > 1 ? "Die Töpfe sind ungleich groß, weil Gruppen zusammenbleiben. Übrige werden untereinander gelost." : "Zufällig verteilt.";
  return { a: mischen(a), b: mischen(b), hinweis };
}

/** Neues Turnier für ein GT aus zwei Töpfen auslosen. Silvester ist Beerpong, sonst Flunkyball. */
export function NeuesTurnier({ daten, neu }: { daten: ReturnType<typeof useTurniere>; neu: (id: string) => void }) {
  const { turniere, offen, meldung } = daten;
  const gts = gtListe();
  const [gt, setGt] = useState(naechstesGt() ?? gts[0]?.gt ?? "");
  const [art, setArt] = useState<Spielart>(spielFuerGt(naechstesGt() ?? gts[0]?.gt ?? "2026-3"));
  const [topf1, setTopf1] = useState("");
  const [topf2, setTopf2] = useState("");
  const [getrennt, setGetrennt] = useState("");
  const [hinweis, setHinweis] = useState("");
  const [show, setShow] = useState<{ id: string; teams: Team[] } | null>(null);
  const [entwurf, setEntwurf] = useState<"laedt" | "bereit" | "speichert" | "gespeichert">("laedt");
  const geladenFuer = useRef("");
  const gespeichert = useRef("");

  // Vorab gefüllte Töpfe je Treffen und Spiel laden …
  useEffect(() => {
    let aus = false;
    const schluessel = `${gt}|${art}`;
    const t = setTimeout(async () => {
      setEntwurf("laedt");
      const { data } = await db.from("topf_entwurf").select("topf1, topf2, getrennt").eq("gt", gt).eq("spiel", art).maybeSingle();
      if (aus) return;
      setTopf1((data?.topf1 ?? []).join("\n")); setTopf2((data?.topf2 ?? []).join("\n")); setGetrennt((data?.getrennt ?? []).join("\n"));
      gespeichert.current = JSON.stringify([data?.topf1 ?? [], data?.topf2 ?? [], data?.getrennt ?? []]);
      geladenFuer.current = schluessel; setEntwurf("bereit");
    }, 0);
    return () => { aus = true; clearTimeout(t); };
  }, [gt, art]);

  // … und Änderungen kurz danach für alle speichern
  useEffect(() => {
    if (geladenFuer.current !== `${gt}|${art}` || entwurf === "laedt") return;
    const stand = JSON.stringify([zerlege(topf1), zerlege(topf2), zerlege(getrennt)]);
    if (stand === gespeichert.current) return;
    const t = setTimeout(async () => {
      setEntwurf("speichert");
      await db.rpc("topf_entwurf_speichern", { gt, spiel: art, topf1: zerlege(topf1), topf2: zerlege(topf2), getrennt: zerlege(getrennt) });
      gespeichert.current = stand;
      setEntwurf("gespeichert");
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topf1, topf2, getrennt]);
  const [tische, setTische] = useState(2);
  const [laeuft, setLaeuft] = useState(false);
  const [sicher, setSicher] = useState(false);

  const t1 = zerlege(topf1), t2 = zerlege(topf2);
  const anzahl = teamsAusToepfen(t1.length, t2.length);
  const f = format(anzahl);
  const gueltig = t1.length > 0 && t2.length > 0 && t1.length + t2.length >= 4 && t1.length + t2.length <= 32;
  const info = gts.find((g) => g.gt === gt);
  const titel = `${SPIELNAME[art]} ${info?.titel ?? ""}`.trim();
  const vorhanden = turniere.find((x) => x.gt === gt && x.spiel === art && x.status !== "fertig");
  const feld = art === "flunkyball" ? "Feld" : "Tisch";

  function verteilen() {
    const r = aufTeilen([...new Set([...t1, ...t2])], zerlege(getrennt));
    setTopf1(r.a.join("\n")); setTopf2(r.b.join("\n")); setSicher(false); setHinweis(r.hinweis);
  }

  async function losen() {
    if (vorhanden && !sicher) { setSicher(true); return; }
    setSicher(false); setLaeuft(true);
    const a = await offen("losen_toepfe", { name: titel, tische, topf1: t1, topf2: t2, spiel: art, gt });
    setLaeuft(false);
    if (a?.id) {
      await db.rpc("topf_entwurf_speichern", { gt, spiel: art, topf1: [], topf2: [], getrennt: [] });
      geladenFuer.current = ""; setTopf1(""); setTopf2(""); setGetrennt("");
      const { data } = await db.from("teams").select("*").eq("turnier_id", a.id);
      if (data?.length) setShow({ id: a.id, teams: data }); else neu(a.id);
    }
  }

  return (
    <Card id="auslosen" title="Neues Turnier auslosen">
      {show && <AuslosungShow titel={titel} teams={show.teams} fertig={() => { const id = show.id; setShow(null); neu(id); }} />}
      {meldung && <p role="alert" className="kante kante-s brand mb-3 p-3 font-semibold text-white">{meldung}</p>}
      <p className="mb-3 text-muted">Je eine Person aus Topf 1 und Topf 2 bilden ein Team. Bleiben in einem Topf Personen übrig, werden sie untereinander gelost.</p>
      <div className="mb-3 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 font-semibold">Treffen
          <select value={gt} onChange={(e) => { setGt(e.target.value); setArt(spielFuerGt(e.target.value)); setSicher(false); }} className={cn(inputClass, "font-normal")}>
            {gts.map((g) => <option key={g.gt} value={g.gt}>{g.titel} · {g.ort}</option>)}
          </select>
        </label>
        <label className="grid gap-1 font-semibold">Spiel
          <select value={art} onChange={(e) => { setArt(e.target.value as Spielart); setSicher(false); }} className={cn(inputClass, "font-normal")}>
            <option value="flunkyball">Flunkyball</option><option value="beerpong">Beerpong</option>
          </select>
        </label>
      </div>
      <p className="mb-3 flex flex-wrap justify-between gap-2 text-sm"><span>Turnier: <b>{titel}</b></span>
        <span className="text-muted" aria-live="polite">{entwurf === "laedt" ? "Lädt Töpfe …" : entwurf === "speichert" ? "Speichert …" : entwurf === "gespeichert" ? "Töpfe gespeichert, alle sehen sie" : "Töpfe werden für alle gespeichert"}</span></p>
      <div className="grid gap-3 sm:grid-cols-2">
        {([["Topf 1", topf1, setTopf1, t1.length], ["Topf 2", topf2, setTopf2, t2.length]] as const).map(([k, wert, setzen, n]) => (
          <label key={k} className="grid gap-1 font-semibold">
            <span className="flex justify-between">{k}<span className="font-normal text-muted">{n} Personen</span></span>
            <textarea value={wert} onChange={(e) => { setzen(e.target.value); setSicher(false); }} placeholder="Ein Name pro Zeile" className="min-h-40 border-b-2 border-border bg-foreground/[.04] p-3 font-normal outline-none focus:border-primary" />
          </label>
        ))}
      </div>
      <label className="mt-3 grid gap-1 font-semibold">
        <span>Nicht zusammen <span className="font-normal text-muted">(optional, je Zeile eine Gruppe, z. B. „Marc, Lia“)</span></span>
        <textarea value={getrennt} onChange={(e) => { setGetrennt(e.target.value); setSicher(false); }} rows={2} placeholder="Marc, Lia" className="border-b-2 border-border bg-foreground/[.04] p-3 font-normal outline-none focus:border-primary" />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant="outline" type="button" disabled={t1.length + t2.length < 2} onClick={verteilen}>Zufällig auf Töpfe verteilen</Button>
        {hinweis && <span className="text-sm text-muted" aria-live="polite">{hinweis}</span>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select aria-label={`${feld}e`} value={tische} onChange={(e) => setTische(Number(e.target.value))} className={inputClass}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} {feld}{n > 1 ? (art === "flunkyball" ? "er" : "e") : ""}</option>)}</select>
        <Button disabled={laeuft || !gueltig} onClick={losen}>{laeuft ? "Lost …" : sicher ? "Wirklich neu auslosen?" : `${anzahl || 0} Teams auslosen`}</Button>
        {sicher && <Button variant="outline" onClick={() => setSicher(false)}>Abbrechen</Button>}
      </div>
      {sicher && <p className="mt-2 text-sm text-muted">„{vorhanden?.name}“ läuft schon für dieses Treffen. Ein neues Turnier ersetzt es nicht, das alte bleibt gespeichert.</p>}
      {t1.length + t2.length > 0 && (
        <p className="mt-3 kante kante-s bg-foreground/[.05] p-3 text-sm">
          {!gueltig ? (t1.length + t2.length > 32 ? "Höchstens 32 Personen." : "Mindestens 4 Personen, in beiden Töpfen jemand.")
            : <>
                <b>{anzahl} Teams</b>{t1.length !== t2.length && ` (${Math.abs(t1.length - t2.length)} ${Math.abs(t1.length - t2.length) === 1 ? "Person" : "Personen"} ohne Partner aus dem anderen Topf${(Math.abs(t1.length - t2.length)) % 2 ? ", eine spielt allein" : ""})`} ·{" "}
                {f.gruppen ? `${f.gruppen} ${f.gruppen === 1 ? "Gruppe" : "Gruppen"} (${f.groessen.join(" + ")}), ${f.gruppenspiele} Gruppenspiele, dann ${f.koSpiele} K.-o.-Spiele` : "direkt ein Finale"}
                {" "}· ca. {dauer(f.gruppenspiele + f.koSpiele, tische)} bei {tische} {feld}{tische > 1 ? (art === "flunkyball" ? "ern" : "en") : ""}
              </>}
        </p>
      )}
    </Card>
  );
}

function Teamnamen({ teams, gesperrt, umbenennen }: { teams: Team[]; gesperrt: boolean; umbenennen: (id: string, name: string) => Promise<unknown> }) {
  const [entwurf, setEntwurf] = useState<Record<string, string>>({});
  return (
    <div>
      {!gesperrt && <p className="mb-1 text-sm text-muted">Gebt euch einen Namen.</p>}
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
